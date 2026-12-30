// Web control panel. Compiled and hosted by start-server.ps1 (Windows PowerShell 5.1 = C# 5 only).
// Listens on 127.0.0.1 only; Tailscale Funnel (setup-web.bat) puts it on the internet with HTTPS.
// Files in data\Portkey_Status (tab separated, one entry per line):
//   web-codes.txt     code, account, expiry ms         written by the resource (/webcode in the game chat)
//   web-access.txt    account, name, rights (v p c u b h a l i)   written by the resource from the ranks in sixski-admin
//   web-live.json     players online                   written by the resource, passed on as it is
//   web-people.txt    key, steam id, JSON            details of players online, only for right i
//   web-sessions.txt  sha256(token), account, expiry   written here
//   web-logins.txt    account, user name, salt, PBKDF2 hash, rounds   written here (own passwords)
//   web-audit.log     time ms, name, action            written here
//   web-game.log      time ms, name, action            written by the resource (restarts asked in the game), taken into web-audit.log
//   ..\Portkey_Chat\log\yyyy-MM-dd.txt   chat history, written by Portkey_Chat: time ms, character|house, name, player name, mode (cmd = a typed command, only in the server log), range, heard by, text
//   ..\sixski-admin\log\yyyy-MM-dd.txt and house.txt   server log, written by sixski-admin: time ms, topic, name, text, small text, house, who, to whom
//   web-errors\yyyy-MM-dd.txt   script errors taken from the server's own log, written here: time ms, script, message, how many times
//   web-announce.request   JSON { at, acc, name, text, st }   written here, taken by the resource
//   base-version.txt  version, size of ArcaneMPServer.exe   written here after an update of the game server
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

public static class PkWeb {
    const long DayMs = 86400000L;
    const int SessionDays = 30, MaxClients = 64, MaxHead = 16384, MaxBody = 2048, MaxNews = 8192, TailBytes = 400000, ChunkBytes = 500000, TailChars = 60000;
    const int IpFails = 5, AllFails = 30;            // wrong codes allowed: per address in 10 minutes / everyone in 1 minute
    const int Rounds = 200000, FreshMinutes = 10;    // password hashing / a login this recent may replace an existing password
    public static string Shell = "powershell.exe";
    public static volatile string State = "off";     // on, pending, stopping, off (set by start-server.ps1)
    public static long StartedAt;
    public static int LoadWaitSec = 60;             // how long one script may take to start
    static volatile int runs;                       // counts server starts
    static string data, logFile, repo, loaded;
    static readonly Dictionary<string, string[]> logins = new Dictionary<string, string[]>();      // by account
    static readonly SemaphoreSlim hashing = new SemaphoreSlim(2);
    static readonly SortedDictionary<string, string[]> pending = new SortedDictionary<string, string[]>(StringComparer.Ordinal);   // by name: { name, old version, new version, new|old|disk|dep, find|wait|load|ok|bad, error text, what changed }; find = not copied yet
    static bool updating, checking; static long updatedAt; static string updateError = ""; static List<string> updateFailed = new List<string>();
    static Dictionary<string, string[]> pages;
    static TcpListener listener;
    static int clients;
    static readonly object gate = new object();
    static readonly ConcurrentQueue<string> commands = new ConcurrentQueue<string>();
    static readonly ConcurrentQueue<string[]> powers = new ConcurrentQueue<string[]>();
    static readonly Dictionary<string, string[]> sessions = new Dictionary<string, string[]>();
    static readonly Dictionary<string, long> used = new Dictionary<string, long>();
    static readonly Dictionary<string, List<long>> fails = new Dictionary<string, List<long>>();
    static readonly List<string[]> audit = new List<string[]>();
    static Dictionary<string, string[]> access = new Dictionary<string, string[]>();
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false);

    public static bool Running { get { return listener != null; } }
    public static string NextCommand() { string s; return commands.TryDequeue(out s) ? s : null; }
    /// <summary>{ "restart" | "stop" | "start" | "cancel", name, minutes, reason[, exact time] } or null</summary>
    public static string[] NextPower() { string[] s; return powers.TryDequeue(out s) ? s : null; }
    static long Now() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }
    public static void MarkStarted(int secondsAgo) { StartedAt = Now() - secondsAgo * 1000L; runs++; State = "on"; string s; while (commands.TryDequeue(out s)) { } 
        if (secondsAgo == 0) lock (gate) { updatedAt = 0; foreach (string k in new List<string>(pending.Keys)) if (pending[k][4] != "find") pending.Remove(k); }      // a fresh server runs everything that was copied
    }

    public static void Start(string dataDir, string serverLog, string repoDir, int port) {
        data = dataDir; logFile = serverLog; repo = repoDir; loaded = CodeStamp();
        string web = Path.Combine(repoDir, "web-control");
        pages = new Dictionary<string, string[]> {
            { "/", new[] { Path.Combine(web, "index.html"), "text/html; charset=utf-8" } },
            { "/app.js", new[] { Path.Combine(web, "app.js"), "text/javascript; charset=utf-8" } },
            { "/finder.html", new[] { Path.Combine(web, "finder.html"), "text/html; charset=utf-8" } },      // empty page: the lists come from /api/finder
            { "/finder.js", new[] { Path.Combine(web, "finder.js"), "text/javascript; charset=utf-8" } },
            { "/plex.css", new[] { Path.Combine(web, "plex.css"), "text/css; charset=utf-8" } },
            { "/pridi.css", new[] { Path.Combine(repoDir, "sixski-admin", "ui", "pridi.css"), "text/css; charset=utf-8" } },
            { "/announce.js", new[] { Path.Combine(repoDir, "sixski-admin", "ui", "announce.js"), "text/javascript; charset=utf-8" } },
            { "/announce.css", new[] { Path.Combine(repoDir, "sixski-admin", "ui", "announce.css"), "text/css; charset=utf-8" } },
            { "/icon.png", new[] { Path.Combine(repoDir, "docs", "join", "icon.png"), "image/png" } },
        };
        foreach (string n in new[] { "core.js", "ribbon.js", "pridi-x.css", "band.png", "left.png", "right.png" })      // the banner the players see
            pages["/sixski-hud/ui/note/" + n] = new[] { Path.Combine(repoDir, "sixski-hud", "ui", "note", n), n.EndsWith(".js") ? "text/javascript; charset=utf-8" : n.EndsWith(".css") ? "text/css; charset=utf-8" : "image/png" };
        foreach (string n in new[] { "castle", "Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff" }) pages["/img/" + n + ".webp"] = new[] { Path.Combine(web, "img", n + ".webp"), "image/webp" };
        BaseInit();
        lock (gate) {
            sessions.Clear(); audit.Clear(); logins.Clear();
            foreach (string[] r in Rows("web-logins.txt", 5) ?? new List<string[]>()) logins[r[0]] = r;
            foreach (string[] r in Rows("web-sessions.txt", 3) ?? new List<string[]>()) if (Num(r[2]) > Now()) sessions[r[0]] = r;
            List<string[]> old = Rows("web-audit.log", 3) ?? new List<string[]>();
            for (int i = Math.Max(0, old.Count - 30); i < old.Count; i++) audit.Add(old[i]);
        }
        TcpListener l = new TcpListener(IPAddress.Loopback, port);
        l.Start(); listener = l;
        Thread t = new Thread(Accept); t.IsBackground = true; t.Start(l);
        Background(delegate() { while (listener == l) { try { TakeNotes(); } catch { } Thread.Sleep(1000); } });
        Background(delegate() { ErrorWatch w = new ErrorWatch(); while (listener == l) { try { w.Step(); } catch { } Thread.Sleep(2000); } });
    }
    public static void Stop() { TcpListener l = listener; listener = null; if (l != null) l.Stop(); }

    static void Accept(object o) {
        TcpListener l = (TcpListener)o;
        while (listener == l) {
            TcpClient c;
            try { c = l.AcceptTcpClient(); } catch { if (listener != l) return; Thread.Sleep(200); continue; }
            if (Interlocked.Increment(ref clients) > MaxClients) { Interlocked.Decrement(ref clients); c.Close(); continue; }
            Thread t = new Thread(delegate() { try { Serve(c); } catch { } finally { c.Close(); Interlocked.Decrement(ref clients); } });
            t.IsBackground = true; t.Start();
        }
    }

    // ---- files ----
    static byte[] ReadAll(string file) {
        // share everything: the resource replaces these files while they may be open here
        using (FileStream s = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
            MemoryStream m = new MemoryStream(); s.CopyTo(m); return m.ToArray();
        }
    }
    /// <summary>null = the file could not be read</summary>
    static List<string[]> Rows(string name, int columns) {
        try {
            List<string[]> list = new List<string[]>();
            foreach (string line in Utf8.GetString(ReadAll(Path.Combine(data, name))).Split('\n')) {
                string[] p = line.TrimEnd('\r').Split('\t');
                if (p.Length == columns) list.Add(p);
            }
            return list;
        } catch { return null; }
    }
    static long Num(string s) { long n; return long.TryParse(s, out n) ? n : 0; }
    static void SaveSessions() { SaveRows("web-sessions.txt", sessions.Values); }
    static bool SaveRows(string name, IEnumerable<string[]> rows) {
        StringBuilder b = new StringBuilder();
        foreach (string[] r in rows) b.Append(string.Join("\t", r)).Append('\n');
        try {
            string f = Path.Combine(data, name);
            File.WriteAllText(f + ".tmp", b.ToString(), Utf8);
            if (File.Exists(f)) File.Replace(f + ".tmp", f, null); else File.Move(f + ".tmp", f);
            return true;
        } catch { return false; }
    }
    static string Clean(string s, int max) {
        s = Regex.Replace(s ?? "", @"[\p{C}\u2028\u2029]+", " ").Trim();
        return s.Length > max ? s.Substring(0, max) : s;
    }
    /// <summary>Restarts asked in the game: Portkey_Status adds lines to web-game.log, they belong in the same history.</summary>
    static void TakeNotes() {
        string f = Path.Combine(data, "web-game.log"), mine = f + ".now";
        if (!File.Exists(mine)) { if (!File.Exists(f)) return; File.Move(f, mine); }      // in use right now = next second
        List<string[]> rows = Rows("web-game.log.now", 3); if (rows == null) return;
        File.Delete(mine);
        foreach (string[] r in rows) if (Num(r[0]) > 0) AuditAt(Num(r[0]), r[1], r[2]);
    }
    public static void Audit(string who, string what) { AuditAt(Now(), who, what); }
    static void AuditAt(long time, string who, string what) {
        string[] r = { time.ToString(), Clean(who, 60), Clean(what, 300) };
        lock (gate) {
            audit.Add(r); if (audit.Count > 30) audit.RemoveAt(0);
            try {
                string f = Path.Combine(data, "web-audit.log");
                if (File.Exists(f) && new FileInfo(f).Length > 2000000) { File.Delete(f + ".old"); File.Move(f, f + ".old"); }
                File.AppendAllText(f, string.Join("\t", r) + "\n", Utf8);
            } catch { }
        }
    }

    // ---- who is asking ----
    static string Hash(string s) {
        using (SHA256 h = SHA256.Create()) return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(s))).Replace("-", "");
    }
    static string NewToken() {
        byte[] b = new byte[32];
        using (RandomNumberGenerator r = RandomNumberGenerator.Create()) r.GetBytes(b);
        return BitConverter.ToString(b).Replace("-", "").ToLowerInvariant();
    }
    /// <summary>{ account, name, rights } as set right now in the game, or null</summary>
    static string[] AccessOf(string account) {
        List<string[]> rows = Rows("web-access.txt", 3);
        lock (gate) {
            if (rows != null) { access = new Dictionary<string, string[]>(); foreach (string[] r in rows) access[r[0]] = r; }
            string[] a; return access.TryGetValue(account, out a) && a[2].IndexOf('v') >= 0 ? a : null;
        }
    }
    static bool TooMany(string who, int max, long window) {
        List<long> l; if (!fails.TryGetValue(who, out l)) return false;
        long from = Now() - window; l.RemoveAll(delegate(long t) { return t < from; });
        if (l.Count == 0) fails.Remove(who);
        return l.Count >= max;
    }
    static void Failed(string who) { List<long> l; if (!fails.TryGetValue(who, out l)) fails[who] = l = new List<long>(); l.Add(Now()); }
    static string TakeCode(string code, string ip, out string account) {
        account = null;
        List<string[]> codes = Rows("web-codes.txt", 3) ?? new List<string[]>();
        lock (gate) {
            if (fails.Count > 5000) fails.Clear();
            if (TooMany("ip " + ip, IpFails, 600000) || TooMany("all", AllFails, 60000)) return "slow";
            foreach (string k in new List<string>(used.Keys)) if (used[k] < Now()) used.Remove(k);
            foreach (string[] r in codes) {
                string key = r[0] + " " + r[2];      // each code works once
                if (r[0] != code || Num(r[2]) < Now() || used.ContainsKey(key)) continue;
                used[key] = Num(r[2]); account = r[1]; return null;
            }
            Failed("ip " + ip); Failed("all"); return "code";
        }
    }

    // ---- own passwords ----
    static string HashPassword(string password, string salt, int rounds) {
        byte[] s = new byte[salt.Length / 2]; for (int i = 0; i < s.Length; i++) s[i] = Convert.ToByte(salt.Substring(i * 2, 2), 16);
        hashing.Wait();
        try { using (Rfc2898DeriveBytes k = new Rfc2898DeriveBytes(password, s, rounds)) return BitConverter.ToString(k.GetBytes(20)).Replace("-", ""); } finally { hashing.Release(); }
    }
    static bool Same(string a, string b) { int d = a.Length ^ b.Length; for (int i = 0; i < a.Length && i < b.Length; i++) d |= a[i] ^ b[i]; return d == 0; }
    static string[] LoginByUser(string user) { foreach (string[] r in logins.Values) if (string.Equals(r[1], user, StringComparison.OrdinalIgnoreCase)) return r; return null; }
    static string CheckPassword(string user, string password, string ip, out string account) {
        account = null; string[] row; string who = "ip " + ip;
        lock (gate) {
            if (fails.Count > 5000) fails.Clear();
            if (TooMany(who, IpFails, 600000) || TooMany("all", AllFails, 60000)) return "slow";
            Failed(who); Failed("all");      // counted before the slow hashing, taken back when the password is right
            row = LoginByUser(user);
        }
        // an unknown name takes as long as a wrong password, so names cannot be guessed
        string hash = HashPassword(password, row == null ? "00000000000000000000000000000000" : row[2], row == null ? Rounds : (int)Num(row[4]));
        if (row == null || !Same(hash, row[3])) return "password";
        lock (gate) foreach (string k in new[] { who, "all" }) { List<long> l; if (fails.TryGetValue(k, out l) && l.Count > 0) l.RemoveAt(l.Count - 1); }
        account = row[1 - 1]; return null;
    }
    static string SetPassword(string account, string session, string user, string password) {
        if (!Regex.IsMatch(user, @"^[\p{L}\p{M}\p{Nd}_.-]{3,20}$") || Regex.IsMatch(user, @"^\d+$")) return "user";
        if (password.Length < 10 || password.Length > 100 || password.IndexOf(user, StringComparison.OrdinalIgnoreCase) >= 0) return "weak";
        lock (gate) {
            string[] mine = sessions[session];
            if (logins.ContainsKey(account) && Now() > Num(mine[2]) - SessionDays * DayMs + FreshMinutes * 60000L) return "old";
            string[] other = LoginByUser(user); if (other != null && other[0] != account) return "taken";
        }
        string salt = NewToken().Substring(0, 32), hash = HashPassword(password, salt, Rounds);
        lock (gate) {
            string[] other = LoginByUser(user), before; if (other != null && other[0] != account) return "taken";
            logins.TryGetValue(account, out before);
            logins[account] = new[] { account, user, salt, hash, Rounds.ToString() };
            if (!SaveRows("web-logins.txt", logins.Values)) { if (before == null) logins.Remove(account); else logins[account] = before; return "save"; }
            // a new password logs out the other browsers of this person
            foreach (string k in new List<string>(sessions.Keys)) if (sessions[k][1] == account && k != session) sessions.Remove(k);
            SaveSessions();
        }
        return null;
    }

    // ---- update scripts (same as update-all.bat) ----
    static string CodeStamp() {
        string s = "";
        foreach (string f in new[] { "start-server.ps1", "base-update.ps1", Path.Combine("web-control", "PkWeb.cs") }) try { s += Hash(Encoding.UTF8.GetString(ReadAll(Path.Combine(repo, f)))); } catch { }
        return s;
    }
    /// <summary>Runs update-all.ps1 and returns its result lines. An error text means nothing was done.</summary>
    static string RunScript(string args, List<string[]> rows) {
        try {
            string file = Path.Combine(data, "web-update.txt"); File.Delete(file);
            ProcessStartInfo i = new ProcessStartInfo(Shell, "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(repo, "update-all.ps1") + "\" -ResourcesDir \"" + Resources + "\" -ResultFile \"" + file + "\" " + args);
            i.UseShellExecute = false; i.CreateNoWindow = true; i.WorkingDirectory = repo;
            i.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0"; i.EnvironmentVariables["GCM_INTERACTIVE"] = "never";     // never wait for a password nobody can type
            using (Process p = Process.Start(i)) {
                if (!p.WaitForExit(300000)) { try { p.Kill(); } catch { } return "timeout"; }
                if (!File.Exists(file)) return "update-all.ps1 stopped (code " + p.ExitCode + ")";
            }
            foreach (string line in Utf8.GetString(ReadAll(file)).Split('\n')) {
                string[] c = line.TrimEnd('\r').Split('\t');
                if (c[0] == "error" && c.Length == 2) return Clean(c[1], 400);
                if ((c[0] == "failed" && c.Length == 2) || ((c[0] == "found" || c[0] == "changed") && c.Length == 5 && Regex.IsMatch(c[1], @"^[\w.-]{1,80}$"))) rows.Add(c);
            }
            return "";
        } catch (Exception e) { return Clean(e.Message, 400); }
    }
    /// <summary>First line of the newest part of CHANGELOG.md: what this version changes.</summary>
    static string Note(string name) {
        try {
            bool inside = false;
            foreach (string line in Utf8.GetString(ReadAll(Path.Combine(repo, name, "CHANGELOG.md"))).Split('\n')) {
                if (line.StartsWith("## ")) { if (inside) break; inside = true; }
                else if (inside && Regex.IsMatch(line, @"^\s*[-*] ")) { string t = Clean(Regex.Replace(line.Trim().Substring(2), @"\*\*|`", ""), 400); return t.Length > 160 ? t.Substring(0, 160).TrimEnd() + "..." : t; }
            }
        } catch { }
        return "";
    }
    /// <summary>Gets the latest code and lists what is new. Nothing is copied or loaded.</summary>
    static void Check() {
        List<string[]> rows = new List<string[]>(), good = new List<string[]>(); List<string> bad = new List<string>();
        string error = RunScript("-List", rows);
        foreach (string[] c in rows) if (c[0] == "failed") bad.Add(c[1]); else good.Add(new[] { c[1], c[2], c[3], c[4], "find", "", "" });
        if (error == "" && State == "on") try { FindUnloaded(good); } catch { }      // extra help only: the list itself is done
        foreach (string[] g in good) g[6] = Note(g[0]);
        lock (gate) {
            if (error == "") {
                foreach (string k in new List<string>(pending.Keys)) if (pending[k][4] == "ok" || pending[k][4] == "find") pending.Remove(k);
                foreach (string[] g in good) {
                    string[] was;
                    if (pending.TryGetValue(g[0], out was)) { if (g[3] == "disk") continue; g[1] = was[1]; g[3] = was[3]; }     // copied before but never loaded: count from what the server runs
                    pending[g[0]] = g;
                }
            }
            updateError = error; updateFailed = bad; updatedAt = Now(); updating = false;
        }
    }
    /// <summary>Copies the chosen scripts, then loads them. which: "*" or one name. The caller has set "updating".</summary>
    static void Install(string which, string who) {
        List<string[]> list = new List<string[]>(), rows = new List<string[]>(); List<string> names = new List<string>(), bad = new List<string>(); string error = "";
        lock (gate) {
            updateError = ""; updateFailed = bad;
            foreach (string[] p in pending.Values) if (p[4] == "find" && (which == "*" || which == p[0])) { list.Add(p); names.Add(p[0]); p[4] = "wait"; p[5] = ""; }
        }
        if (list.Count > 0) {
            error = RunScript("-NoPull -Only \"" + string.Join(",", names.ToArray()) + "\"", rows);
            lock (gate) {
                foreach (string[] p in list) {
                    string[] row = rows.Find(delegate(string[] c) { return c[1] == p[0]; });
                    if (error != "" || (row != null && row[0] == "failed")) { p[4] = "find"; if (error == "") bad.Add(p[0]); }
                    else if (row != null) p[2] = row[3];
                    pending[p[0]] = p;       // a server start clears the list
                }
                updateError = error; updatedAt = Now();
            }
        }
        if (error == "" && State == "on") Load(which, who); else lock (gate) updating = false;
    }
    static string Resources { get { return Path.Combine(Path.GetFullPath(Path.Combine(data, "..", "..")), "resources"); } }
    static string Manifest(string name) { try { return Utf8.GetString(ReadAll(Path.Combine(Resources, name, "package.json"))); } catch { return ""; } }
    /// <summary>Adds scripts that were copied earlier (update-all.bat) but are newer than what the server is running.</summary>
    static void FindUnloaded(List<string[]> good) {
        DateTime boot = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(StartedAt);
        Dictionary<string, DateTime> began = new Dictionary<string, DateTime>();
        string dir = Path.GetDirectoryName(logFile), stem = Path.GetFileNameWithoutExtension(logFile);
        if (Directory.Exists(dir)) foreach (string f in Directory.GetFiles(dir, stem + "*.log")) {      // the log goes on in name.1.log, name.2.log ...
            if (File.GetLastWriteTimeUtc(f) < boot) continue;
            using (StreamReader r = new StreamReader(new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete), Utf8)) {
                string line; while ((line = r.ReadLine()) != null) {
                    int at = line.IndexOf("] Started JS resource: ", StringComparison.Ordinal); if (at < 0 || line.Length < 24) continue;
                    string name = line.Substring(at + 23).Trim(); DateTime t, old;
                    if (!DateTime.TryParseExact(line.Substring(1, 23), "yyyy-MM-dd HH:mm:ss.fff", CultureInfo.InvariantCulture, DateTimeStyles.AssumeLocal | DateTimeStyles.AdjustToUniversal, out t)) continue;
                    if (!began.TryGetValue(name, out old) || t > old) began[name] = t;
                }
            }
        }
        foreach (string from in Directory.GetDirectories(repo)) {
            string name = Path.GetFileName(from), to = Path.Combine(Resources, name); DateTime since;
            if (!Regex.IsMatch(name, @"^[\w.-]{1,80}$") || !File.Exists(Path.Combine(from, "package.json")) || !Directory.Exists(to)) continue;
            if (good.Exists(delegate(string[] g) { return g[0] == name; })) continue;
            if (!began.TryGetValue(name, out since) || since < boot) since = boot;
            foreach (string f in Directory.GetFiles(from, "*", SearchOption.AllDirectories)) {
                FileInfo a = new FileInfo(f), b = new FileInfo(Path.Combine(to, f.Substring(from.Length + 1)));
                // same size and time = our copy; files the server or an admin changed do not count
                if (!b.Exists || a.Length != b.Length || Math.Abs((a.LastWriteTimeUtc - b.LastWriteTimeUtc).TotalSeconds) > 2 || b.LastWriteTimeUtc <= since) continue;
                Match v = Regex.Match(Manifest(name), "\"version\"\\s*:\\s*\"([^\"]{1,40})\"");
                good.Add(new[] { name, "", v.Groups[1].Value, "disk", "wait", "", "" }); break;
            }
        }
    }
    /// <summary>What others need comes first: sixski-admin, then by resourceDependencies.</summary>
    static List<string[]> Order(List<string[]> list) {
        List<string[]> left = new List<string[]>(list), done = new List<string[]>();
        left.Sort(delegate(string[] a, string[] b) { return a[0] == b[0] ? 0 : a[0] == "sixski-admin" ? -1 : b[0] == "sixski-admin" ? 1 : string.CompareOrdinal(a[0], b[0]); });
        Dictionary<string, string> needs = new Dictionary<string, string>();
        foreach (string[] p in left) needs[p[0]] = Regex.Match(Manifest(p[0]), "\"resourceDependencies\"\\s*:\\s*\\[([^\\]]*)\\]").Groups[1].Value;
        while (left.Count > 0) {
            string[] next = left.Find(delegate(string[] p) { return !left.Exists(delegate(string[] o) { return o != p && needs[p[0]].Contains("\"" + o[0] + "\""); }); }) ?? left[0];
            left.Remove(next); done.Add(next);
        }
        return done;
    }

    // ---- load updated scripts into the running server ----
    class Tail {      // what the server has printed since this object was made
        long pos; List<byte> rest = new List<byte>(); public string Text = "";
        public Tail() { try { pos = new FileInfo(logFile).Length; } catch { } }
        public string Read() {
            try {
                using (FileStream f = new FileStream(logFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
                    if (f.Length < pos) { pos = 0; rest.Clear(); }      // a new log file was started
                    f.Seek(pos, SeekOrigin.Begin); byte[] buf = new byte[65536]; int got;
                    while ((got = f.Read(buf, 0, buf.Length)) > 0) { pos += got; for (int i = 0; i < got; i++) rest.Add(buf[i]); }
                }
                int end = rest.LastIndexOf(10) + 1;      // whole lines only
                if (end > 0) { Text += Regex.Replace(Utf8.GetString(rest.ToArray(), 0, end), "\u001b\\[[0-9;?]*[A-Za-z]|\r", ""); rest.RemoveRange(0, end); }
            } catch { }
            return Text;
        }
    }
    static bool Gone(int run) { return runs != run || (State != "on" && State != "pending"); }
    static bool WaitFor(Tail tail, string pattern, int sec, int run) {
        DateTime until = DateTime.UtcNow.AddSeconds(sec);
        while (!Gone(run)) { if (Regex.IsMatch(tail.Read(), pattern, RegexOptions.Multiline)) return true; if (DateTime.UtcNow > until) return false; Thread.Sleep(200); }
        return false;
    }
    static string Errors(string text, string name) {
        StringBuilder b = new StringBuilder(); bool mine = false; int lines = 0;
        foreach (string line in text.Split('\n')) {
            Match m = Regex.Match(line, @"^\[[^\]]*\] \[([^\]]*)\] \[(\w+)\] (.*)$");
            if (m.Success) {
                Match tag = Regex.Match(m.Groups[3].Value, @"^\[([^\]]*)\]");      // [Scripting] lines of other scripts are not about this one
                mine = (m.Groups[2].Value == "error" || m.Groups[2].Value == "critical") && (tag.Success && tag.Groups[1].Value != "" ? tag.Groups[1].Value == name : m.Groups[1].Value == "Scripting" || line.Contains(name));
            }
            if (mine && line.Trim() != "" && lines++ < 6) b.Append(m.Success ? m.Groups[3].Value : line).Append(' ');
        }
        return Clean(Regex.Replace(b.ToString().Replace("[" + name + "] ", ""), @"\s+", " "), 400);
    }
    static void Mark(string[] p, string status, string note) { lock (gate) { p[4] = status; p[5] = note; } }
    /// <summary>"ensure" restarts or starts a script and reads package.json again. The console repeats its name even when it failed, only "Started JS resource" counts.</summary>
    static void LoadOne(string[] p, string who, int run) {
        string n = Regex.Escape(p[0]), ok = "\\] Started JS resource: " + n + "$";
        Tail tail = new Tail(); Mark(p, "load", ""); Audit(who, "> ensure " + p[0]); commands.Enqueue("ensure " + p[0]);
        bool seen = WaitFor(tail, ok + "|\\] (?:ensure: |Failed to ensure )'" + n + "'", LoadWaitSec, run);
        if (seen && !Regex.IsMatch(tail.Text, ok, RegexOptions.Multiline)) {
            commands.Enqueue("start " + p[0]);       // prints the reason
            WaitFor(tail, ok + "|\\] (?:start: |Failed to start )'" + n + "'", 15, run);
            if (!Gone(run)) { Thread.Sleep(500); tail.Read(); }
        }
        if (Gone(run)) { Mark(p, "wait", ""); return; }
        if (Regex.IsMatch(tail.Text, ok, RegexOptions.Multiline)) Mark(p, "ok", ""); else Mark(p, "bad", Errors(tail.Text, p[0]));
    }
    /// <summary>which: "*" or one name. The caller has set "updating".</summary>
    static void Load(string which, string who) {
        try {
            int run = runs; List<string[]> list = new List<string[]>(); Tail all = new Tail();
            lock (gate) foreach (string[] p in pending.Values) if (p[4] != "ok" && p[4] != "find" && (which == "*" || which == p[0])) list.Add(p);
            if (list.Count == 0) return;
            foreach (string[] p in list) Mark(p, "wait", "");
            if (list.Exists(delegate(string[] p) { return p[3] != "old"; })) commands.Enqueue("refresh");       // finds folders added since the server started
            foreach (string[] p in Order(list)) { if (Gone(run)) return; LoadOne(p, who, run); }
            // scripts that depend on a reloaded one stop with it and must come back
            List<string> down = Down(all.Read()); if (down.Count > 0 && !Gone(run)) { Thread.Sleep(3000); down = Down(all.Read()); }
            foreach (string name in down) {
                if (Gone(run)) return;
                string[] was, p = { name, "", "", "dep", "wait", "", "" };
                lock (gate) {
                    if (!pending.TryGetValue(name, out was)) pending[name] = p;
                    else if (list.Contains(was)) continue;
                    else if (was[4] != "find") p = was;
                }
                LoadOne(p, who, run);
                if (was != null && was != p && p[4] == "bad") Mark(was, "find", p[5] == "" ? "?" : p[5]);      // still waiting to be updated, but its old version did not come back
            }
        } finally { lock (gate) updating = false; }
    }
    static List<string> Down(string text) {
        List<string> down = new List<string>();
        foreach (Match m in Regex.Matches(text, @"\] (Started|Stopped) JS resource: ([\w.-]{1,80})$", RegexOptions.Multiline)) { down.Remove(m.Groups[2].Value); if (m.Groups[1].Value == "Stopped") down.Add(m.Groups[2].Value); }
        return down;
    }
    static void Background(ThreadStart work) { Thread t = new Thread(work); t.IsBackground = true; t.Start(); }

    // ---- update the game server itself (ArcaneMP) ----
    // go -> load (download) -> check (base-update.ps1 unpacks) -> wait (until the time) -> swap, start (start-server.ps1) -> ok | bad
    // The server closes through the normal restart plan of Portkey_Status, so players are warned and anyone can cancel it.
    public static string BaseUrl = @"^https://api\.mafiahub\.dev/mods/da40b75a-7565-4e9f-8af4-4af34fe93a5f/builds/[0-9a-f-]{36}/download$";
    public static string BaseArgs = "";                                                  // tests: "-AllowUnsigned"
    public static string TagHost = "https://ghcr.io";                                    // the public list of ArcaneMP versions
    public static long BaseFree = 1200000000L;                                           // free disk space needed: zip, unpacked files and a backup
    const long PlanMs = 15 * 60000L;                                                     // Portkey_Status can count down from here
    static string bStep = "", bTo = "", bError = "", bBack = "", bCur = "", bLatest = "", bWho = "", bFrom = "", bSaved = "";
    static long bGot, bSize, bWhen, bLatestAt; static bool bIsBack, bWasLive, bLooking, bPlan; static int bJob;
    static string Root { get { return Path.GetFullPath(Path.Combine(data, "..", "..")); } }
    static string Exe { get { return Path.Combine(Root, "ArcaneMPServer.exe"); } }
    static string Stage { get { return Path.Combine(Root, "base-update"); } }
    static string Backups { get { return Path.Combine(Root, "base-backup"); } }
    static bool BaseBusy { get { return bStep == "load" || bStep == "check" || bStep == "wait" || bStep == "swap" || bStep == "start"; } }
    static void BaseInit() {
        lock (gate) { bJob++; bStep = bError = ""; bPlan = false; }
        try { if (Directory.Exists(Stage)) Directory.Delete(Stage, true); } catch { }
        Background(BaseVersion);
    }
    /// <summary>The version is only written inside the program, right after the 40 digit commit.</summary>
    static void BaseVersion() {
        string v = "";
        try {
            string size = new FileInfo(Exe).Length.ToString(); List<string[]> kept = Rows("base-version.txt", 2);
            if (kept != null && kept.Count > 0 && kept[0][1] == size) v = kept[0][0];
            else v = Regex.Match(Encoding.GetEncoding(28591).GetString(ReadAll(Exe)), "[0-9a-f]{40}\0{1,8}(\\d{1,3}\\.\\d{1,3}\\.\\d{1,3})\0").Groups[1].Value;
        } catch { }
        lock (gate) { bCur = v; bBack = ""; string dir = BackupDir(out bBack); if (dir == null) bBack = ""; }
    }
    static bool Older(string a, string b) { Version x, y; return Version.TryParse(a, out x) && Version.TryParse(b, out y) && x < y; }
    /// <summary>The newest backup of an older version than the one in use, or null.</summary>
    static string BackupDir(out string version) {
        version = ""; string best = null, stamp = "";
        try {
            foreach (string d in Directory.GetDirectories(Backups)) {
                Match m = Regex.Match(Path.GetFileName(d), @"^(\d+\.\d+\.\d+)_(\d{8}-\d{6})$");
                if (!m.Success || !Older(m.Groups[1].Value, bCur) || string.CompareOrdinal(m.Groups[2].Value, stamp) <= 0 || !File.Exists(Path.Combine(d, "server", "ArcaneMPServer.exe"))) continue;
                best = d; stamp = m.Groups[2].Value; version = m.Groups[1].Value;
            }
        } catch { }
        return best;
    }
    static string Get(string url, string token) {
        HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.Timeout = q.ReadWriteTimeout = 15000; q.UserAgent = "start-server";
        if (token != null) q.Headers["Authorization"] = "Bearer " + token;
        using (WebResponse a = q.GetResponse()) using (StreamReader r = new StreamReader(a.GetResponseStream(), Utf8)) return r.ReadToEnd();
    }
    /// <summary>Looks for the newest version every 30 minutes while someone with the right has the page open.</summary>
    static void BaseLook() {
        lock (gate) { if (bLooking || Now() < bLatestAt) return; bLooking = true; }
        Background(delegate() {
            string best = "";
            try {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                const string name = "arcane-mp/arcanemp-server";
                string token = Regex.Match(Get(TagHost + "/token?scope=repository:" + name + ":pull", null), "\"token\"\\s*:\\s*\"([^\"]+)\"").Groups[1].Value;
                foreach (Match m in Regex.Matches(Get(TagHost + "/v2/" + name + "/tags/list?n=1000", token), "\"(\\d{1,3}\\.\\d{1,3}\\.\\d{1,3})\"")) if (best == "" || Older(best, m.Groups[1].Value)) best = m.Groups[1].Value;
            } catch { }
            lock (gate) { if (best != "") bLatest = best; bLatestAt = Now() + (best == "" ? 5 : 30) * 60000L; bLooking = false; }
        });
    }
    static bool BaseMine(int job) { lock (gate) return bJob == job && (bStep == "load" || bStep == "check" || bStep == "wait"); }
    static void BaseFail(int job, string why) { lock (gate) if (bJob == job) { bStep = "error"; bError = why; bPlan = false; } }
    static void BaseRun(string url, int job) {
        string dir = Path.Combine(Stage, job.ToString()), zip = Path.Combine(dir, "a.zip");
        try {
            if (url != null) {
                Directory.CreateDirectory(dir);
                if (new DriveInfo(Path.GetPathRoot(Root)).AvailableFreeSpace < BaseFree) { BaseFail(job, "disk"); return; }
                try { if (!BaseDownload(url, zip, job)) return; } catch (Exception e) { BaseFail(job, "load " + Clean(e.Message, 200)); return; }
                lock (gate) { if (bJob != job || bStep != "load") return; bStep = "check"; }
                string result = Path.Combine(dir, "result.txt");
                ProcessStartInfo i = new ProcessStartInfo(Shell, "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(repo, "base-update.ps1") + "\" -Mode unpack -Zip \"" + zip + "\" -Out \"" + Path.Combine(dir, "server") + "\" -Current \"" + bCur + "\" -Result \"" + result + "\" " + BaseArgs);
                i.UseShellExecute = false; i.CreateNoWindow = true; i.WorkingDirectory = dir;
                using (Process p = Process.Start(i)) if (!p.WaitForExit(600000)) { try { p.Kill(); } catch { } }
                string[] r = File.Exists(result) ? Utf8.GetString(ReadAll(result)).Trim().Split('\t') : new[] { "error", "unpack" };
                try { File.Delete(zip); } catch { }
                if (r[0] != "ok" || r.Length != 2) { BaseFail(job, r.Length > 1 ? Clean(r[1], 200) : "unpack"); return; }
                lock (gate) { if (bJob != job || bStep != "check") return; bTo = r[1]; bFrom = Path.Combine(dir, "server"); bStep = "wait"; }
            }
            BaseWait(job);
        } catch (Exception e) { BaseFail(job, "unpack " + Clean(e.Message, 200)); }
        finally {
            bool keep; lock (gate) keep = bJob == job && (bStep == "swap" || bStep == "start");      // start-server.ps1 is copying from here
            if (!keep) try { if (Directory.Exists(dir)) Directory.Delete(dir, true); } catch { }
        }
    }
    static bool BaseDownload(string url, string file, int job) {
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        HttpWebRequest q = (HttpWebRequest)WebRequest.Create(url); q.Timeout = q.ReadWriteTimeout = 60000; q.UserAgent = "start-server";
        using (WebResponse a = q.GetResponse()) using (Stream from = a.GetResponseStream()) using (FileStream to = new FileStream(file, FileMode.Create)) {
            long size = a.ContentLength; if (size <= 0 || size > 3000000000L) throw new IOException("size " + size);
            lock (gate) bSize = size;
            byte[] buf = new byte[262144]; int n; long got = 0;
            while ((n = from.Read(buf, 0, buf.Length)) > 0) { to.Write(buf, 0, n); got += n; if (!BaseMine(job)) return false; lock (gate) bGot = got; }
            if (got != size) throw new IOException("only " + got + " of " + size + " bytes");
        }
        return true;
    }
    /// <summary>{ kind, base } of the plan that is counting down now, or null</summary>
    static string[] LivePlan() {
        try {
            string f = Path.Combine(data, "web-live.json"); if ((DateTime.UtcNow - File.GetLastWriteTimeUtc(f)).TotalSeconds >= 20) return null;
            Match m = Regex.Match(Utf8.GetString(ReadAll(f)), "\"plan\":\\{\"kind\":\"(\\w+)\"[^}]*\\}"); return m.Success ? new[] { m.Groups[1].Value, m.Value.Contains("\"base\":true") ? "base" : "" } : null;
        } catch { return null; }
    }
    static void BaseWait(int job) {
        long asked = 0, askedFor = -1, gone = 0; bool seen = false, begun = false; int tries = 0;
        while (BaseMine(job)) {
            long when; string who; lock (gate) { when = bWhen; who = bWho; }
            long now = Now(), left = when - now; string state = State;
            if (state == "off") {      // nobody to warn: start-server swaps the files before it starts
                asked = 0; askedFor = -1; seen = false;
                if (left <= 0 && !begun && powers.IsEmpty) { begun = true; powers.Enqueue(new[] { "start", who, "0", "" }); }
            } else if (state == "on") {
                begun = false; string[] plan = LivePlan(); bool mine = plan != null && plan[1] == "base";
                if (left > PlanMs) {
                    if (asked > 0 && powers.IsEmpty) { if (mine) powers.Enqueue(new[] { "cancel", who, "0", "" }); asked = 0; askedFor = -1; seen = false; lock (gate) bPlan = false; }
                } else if (askedFor != when) {
                    if (plan == null || mine) {      // someone else's restart takes the update along
                        if (powers.IsEmpty) {
                            bool soon = left <= 15000;
                            powers.Enqueue(new[] { "restart", who, soon ? "0" : Math.Max(1, Math.Min(15, (left + 59999) / 60000)).ToString(), "", soon ? "0" : when.ToString() });
                            asked = now; askedFor = when; seen = false; gone = 0; lock (gate) bPlan = true;
                        }
                    }
                } else if (mine) { seen = true; gone = 0; }
                else if (seen) {
                    if (gone == 0) gone = now;
                    else if (now - gone > 10000) { lock (gate) if (bJob == job && bStep == "wait") { bStep = "error"; bError = "cancelled"; bPlan = false; } return; }      // "cancel" in the game or on the page
                } else if (now - asked > 40000) { if (++tries >= 3) { BaseFail(job, "status"); return; } askedFor = -1; }
            }
            Thread.Sleep(500);
        }
    }
    /// <summary>Called while the server is closed. { folder with the new files, backup folder } when an update is ready, else null.</summary>
    public static string[] TakeBase() {
        lock (gate) {
            if (bStep != "wait") return null;
            bStep = "swap"; bPlan = false; bWasLive = File.Exists(Path.Combine(data, "web-live.json"));
            bSaved = Path.Combine(Backups, (bCur == "" ? "unknown" : bCur) + "_" + DateTime.Now.ToString("yyyyMMdd-HHmmss"));
            return new[] { bFrom, bSaved, bTo };
        }
    }
    /// <summary>error "" = the new files are in place and the server is about to start</summary>
    public static void BaseSwapped(string error) {
        lock (gate) { if (error == "") { SaveBaseVersion(bTo); bCur = bTo; bStep = "start"; } else { bStep = "error"; bError = "swap " + Clean(error, 200); } }
        try { if (Directory.Exists(Stage)) Directory.Delete(Stage, true); } catch { }
    }
    static void SaveBaseVersion(string v) { try { SaveRows("base-version.txt", new[] { new[] { v, new FileInfo(Exe).Length.ToString() } }); } catch { } }
    /// <summary>"" = nothing to decide, "ok" = the new version works, else why it does not</summary>
    public static string BaseVerdict(int upSeconds) {
        lock (gate) if (bStep != "start") return "";
        bool live = false; try { live = File.GetLastWriteTimeUtc(Path.Combine(data, "web-live.json")) > new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(StartedAt + 1000); } catch { }
        if (live ? upSeconds >= 15 : upSeconds >= SilentSec && !bWasLive) {
            lock (gate) { bStep = "ok"; BackupDir(out bBack); }
            Audit("", "db:ok " + bTo); return "ok";
        }
        return upSeconds >= SilentSec ? "silent" : "";
    }
    public static int SilentSec = 240;       // the new version runs but Portkey_Status does not answer
    /// <summary>The folder to put back after a failed start, or null when no update was just made.</summary>
    public static string BaseUndo() { lock (gate) return bStep == "start" ? Path.Combine(bSaved, "server") : null; }
    public static void BaseUndone(string why, string error) {
        Audit("", "db:bad " + bTo);
        lock (gate) { bStep = "bad"; bError = error == "" ? why : "swap " + Clean(error, 200); }
        try { File.Delete(Path.Combine(data, "base-version.txt")); } catch { }
        BaseVersion();
    }
    static void BaseRequest(NetworkStream s, string[] me, string body) {
        string[] part = body.Split('\n'); string what = part[0].Trim(); long sec = 0;
        string last = part[part.Length - 1].Trim();
        if (what == "go" || what == "time") { if (part.Length != (what == "go" ? 3 : 2) || !Regex.IsMatch(last, @"^\d{1,5}$") || (sec = Num(last)) > 86400) { Error(s, 400, "what"); return; } }
        else if (part.Length != 1) { Error(s, 400, "what"); return; }
        string note, url = null; int job = 0; bool stop = false;
        lock (gate) {
            if (what == "go" || what == "back") {
                if (BaseBusy) { Error(s, 409, "busy"); return; }
                if (what == "go") { url = part[1].Trim(); if (!Regex.IsMatch(url, BaseUrl)) { Error(s, 400, "link"); return; } }
                string dir = null, v = ""; if (what == "back" && (dir = BackupDir(out v)) == null) { Error(s, 409, "what"); return; }
                job = ++bJob; bStep = what == "go" ? "load" : "wait"; bTo = v; bFrom = dir == null ? "" : Path.Combine(dir, "server"); bIsBack = what == "back"; bError = ""; bGot = bSize = 0; bPlan = false; bWho = me[1]; bWhen = Now() + sec * 1000;
                note = what == "back" ? "db:back " + v : sec == 0 ? "db" : "db " + bWhen;
            } else if (what == "time") {
                if (bStep != "load" && bStep != "check" && bStep != "wait") { Error(s, 409, "late"); return; }
                bWhen = Now() + sec * 1000; bWho = me[1]; note = sec == 0 ? "db" : "db " + bWhen;
            } else if (what == "cancel") {
                if ((bStep != "load" && bStep != "check" && bStep != "wait") || State == "stopping") { Error(s, 409, "late"); return; }
                bJob++; bStep = ""; stop = bPlan; bPlan = false; note = "db:cancel";
            } else { Error(s, 400, "what"); return; }
        }
        if (stop) powers.Enqueue(new[] { "cancel", me[1], "0", "" });
        Audit(me[1], note);
        if (job > 0) Background(delegate() { BaseRun(url, job); });
        Json(s, 200, "{}");
    }
    static void BaseJson(StringBuilder b) {
        BaseLook();
        lock (gate) b.Append(",\"base\":{\"latest\":").Append(Q(Older(bLatest, bCur) ? "" : bLatest)).Append(",\"step\":").Append(Q(bStep)).Append(",\"to\":").Append(Q(bTo)).Append(",\"got\":").Append(bGot).Append(",\"size\":").Append(bSize)
            .Append(",\"left\":").Append(Math.Max(0, (bWhen - Now()) / 1000)).Append(",\"job\":").Append(bJob).Append(",\"isBack\":").Append(bIsBack ? "true" : "false").Append(",\"error\":").Append(Q(bError)).Append(",\"back\":").Append(Q(BaseBusy ? "" : bBack)).Append("}");
    }

    // ---- announcement: Portkey_Status shows it to everyone ----
    static string Announce(string[] me, string body) {
        int cut = body.IndexOf('\n'); if (cut < 0) return "empty";
        string st = body.Substring(0, cut), text = Regex.Replace(body.Substring(cut + 1), "[\\p{Cc}\u2028\u2029-[\n]]", " ");      // same length: st counts characters
        if (text.Trim() == "" || text.Length > 300) return "empty";
        if (!Regex.IsMatch(st, "^\\[(?:\\[\\d{1,3},\"[lb]?\",[01],\"\\w{0,12}\"\\](?:,(?=\\[))?)*\\]$")) return "what";
        if (State != "on") return "off";
        string file = Path.Combine(data, "web-announce.request"), live = Path.Combine(data, "web-live.json");
        try { if ((DateTime.UtcNow - File.GetLastWriteTimeUtc(live)).TotalSeconds >= 20) return "off"; if (!Utf8.GetString(ReadAll(live)).Contains("\"players\":[{")) return "noone"; } catch { return "off"; }
        lock (gate) {
            if (File.Exists(file)) { if ((DateTime.UtcNow - File.GetLastWriteTimeUtc(file)).TotalSeconds < 20) return "slow"; try { File.Delete(file); } catch { return "save"; } }
            try { File.WriteAllText(file + ".tmp", "{\"at\":" + Now() + ",\"acc\":" + Q(me[0]) + ",\"name\":" + Q(me[1]) + ",\"text\":" + Q(text) + ",\"st\":" + st + "}", Utf8); File.Move(file + ".tmp", file); } catch { return "save"; }
        }
        Audit(me[1], "announce: " + Clean(text, 120)); return null;
    }

    // ---- chat history ----
    /// <summary>One file a day, newest first. Portkey_Chat deletes the old ones.</summary>
    static List<string> ChatFiles() {
        List<string> list = new List<string>();
        try { foreach (string f in Directory.GetFiles(Path.Combine(data, "..", "Portkey_Chat", "log"), "*.txt")) if (Regex.IsMatch(Path.GetFileName(f), @"^\d{4}-\d\d-\d\d\.txt$")) list.Add(f); } catch { }
        list.Sort(StringComparer.Ordinal); list.Reverse(); return list;
    }
    static string ChatStamp(List<string> files) { try { return files.Count == 0 ? "none" : Path.GetFileName(files[0]) + ":" + new FileInfo(files[0]).Length; } catch { return ""; } }
    static string[] ChatRow(string line) {
        string[] p = line.TrimEnd('\r').Split('\t'); return p.Length == 8 && Num(p[0]) > 0 && Array.IndexOf(ChatModes, p[4]) >= 0 ? p : null;
    }
    static readonly string[] ChatModes = { "say", "me", "do", "ooc" };
    static string chatStamp = "", chatLast = "";
    /// <summary>The newest line, for the menu. Read again only when the file has grown.</summary>
    static string ChatLast() {
        List<string> files = ChatFiles(); string stamp = ChatStamp(files);
        lock (gate) if (stamp == chatStamp) return chatLast;
        string last = "";
        try {
            foreach (string file in files) {
                using (FileStream s = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
                    s.Seek(-Math.Min(s.Length, 65536), SeekOrigin.End); byte[] buf = new byte[65536]; int n = 0, got; while (n < buf.Length && (got = s.Read(buf, n, buf.Length - n)) > 0) n += got;
                    string[] lines = Utf8.GetString(buf, 0, n).Split('\n');
                    for (int i = lines.Length - 2; i >= 0 && last == ""; i--) { string[] p = ChatRow(lines[i]); if (p != null) last = p[2] + ": " + Clean(p[7], 80); }
                }
                if (last != "") break;
            }
        } catch { return last; }
        lock (gate) { chatStamp = stamp; chatLast = last; } return last;
    }
    /// <summary>body: "how many\nmode or empty\nstamp of the last answer or empty\nsearch text". Newest lines that match, oldest first.</summary>
    static string ChatJson(string body) {
        string[] part = body.Split(new[] { '\n' }, 4); int max;
        if (part.Length != 4 || !int.TryParse(part[0], out max) || max < 1 || max > 3000 || (part[1] != "" && Array.IndexOf(ChatModes, part[1]) < 0)) return null;
        List<string> files = ChatFiles(); string stamp = ChatStamp(files), find = Clean(part[3], 100);
        if (stamp != "" && part[2] == stamp) return "{\"same\":true}";
        List<string[]> rows = new List<string[]>(); bool more = false;
        foreach (string file in files) {
            string[] lines; try { lines = Utf8.GetString(ReadAll(file)).Split('\n'); } catch { continue; }
            for (int i = lines.Length - 2; i >= 0 && !more; i--) {      // the last piece is a line that is still being written, or empty
                string[] p = ChatRow(lines[i]);
                if (p == null || (part[1] != "" && p[4] != part[1])) continue;
                if (find != "" && p[2].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0 && p[3].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0 && p[7].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0) continue;
                if (rows.Count == max) more = true; else rows.Add(p);
            }
            if (more) break;
        }
        StringBuilder b = new StringBuilder("{\"stamp\":").Append(Q(stamp)).Append(",\"more\":").Append(more ? "true" : "false").Append(",\"chat\":[");
        for (int i = rows.Count - 1; i >= 0; i--) {
            string[] p = rows[i];
            b.Append("{\"t\":").Append(Num(p[0])).Append(",\"n\":").Append(Q(p[2])).Append(",\"g\":").Append(Q(p[3])).Append(",\"m\":").Append(Q(p[4])).Append(",\"r\":").Append(Q(p[5])).Append(",\"h\":").Append(Num(p[6])).Append(",\"x\":").Append(Q(p[7])).Append(i > 0 ? "}," : "}");
        }
        return b.Append("]}").ToString();
    }

    // ---- server log ----
    const int LogDays = 30;
    static string ErrorDir { get { return Path.Combine(data, "web-errors"); } }
    static string ThaiDay(long t) { return new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc).AddMilliseconds(t + 7 * 3600000L).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture); }
    /// <summary>Copies script errors out of the server's log. The same error again within 10 minutes is only counted.</summary>
    class ErrorWatch {
        class Hit { public long At, Last; public string Day, Name, Text; public int Count; public bool Dirty; }
        long pos = -1; List<byte> rest = new List<byte>(); string pruned = "";
        readonly Dictionary<string, Hit> hits = new Dictionary<string, Hit>();
        public void Step() {
            byte[] buf = new byte[65536]; int got;
            if (File.Exists(logFile)) using (FileStream f = new FileStream(logFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
                if (pos < 0) pos = f.Length; else if (f.Length < pos) { pos = 0; rest.Clear(); }      // a new log file was started
                f.Seek(pos, SeekOrigin.Begin);
                while ((got = f.Read(buf, 0, buf.Length)) > 0) { pos += got; for (int i = 0; i < got; i++) rest.Add(buf[i]); }
            }
            int end = rest.LastIndexOf(10) + 1;
            if (end > 0) {
                string[] lines = Regex.Replace(Utf8.GetString(rest.ToArray(), 0, end), "\u001b\\[[0-9;?]*[A-Za-z]|\r", "").Split('\n'); rest.RemoveRange(0, end);
                foreach (string line in lines) Take(line);
            } else if (rest.Count > 1000000) rest.Clear();
            Save();
        }
        void Take(string line) {
            Match m = Regex.Match(line, @"^\[[^\]]*\] \[Scripting\] \[error\] \[([^\]]{1,80})\] (.+)$"); if (!m.Success) return;
            string name = m.Groups[1].Value, text = m.Groups[2].Value;
            if (text.StartsWith("[" + name + "] ")) text = text.Substring(name.Length + 3);
            if (text.StartsWith("WATCH ")) return;      // suspected cheating has its own topic
            text = Clean(text, 300); if (text == "") return;
            string key = name + "|" + Regex.Replace(text, @"\d+", "#"); long now = Now(); Hit h;
            if (!hits.TryGetValue(key, out h) || now - h.At > 600000 || h.Day != ThaiDay(now)) {
                if (hits.Count >= 300 && h == null) return;      // a script gone wild does not fill the disk
                hits[key] = h = new Hit(); h.At = now; h.Day = ThaiDay(now); h.Name = Clean(name, 80); h.Text = text;
            }
            h.Count++; h.Last = now; h.Dirty = true;
        }
        void Save() {
            long now = Now(); string today = ThaiDay(now);
            Dictionary<string, List<Hit>> days = new Dictionary<string, List<Hit>>();
            foreach (Hit h in hits.Values) if (h.Dirty) { List<Hit> l; if (!days.TryGetValue(h.Day, out l)) days[h.Day] = l = new List<Hit>(); l.Add(h); }
            foreach (KeyValuePair<string, List<Hit>> d in days) {
                Directory.CreateDirectory(ErrorDir);
                string f = Path.Combine(ErrorDir, d.Key + ".txt"); List<string> lines = File.Exists(f) ? new List<string>(File.ReadAllLines(f, Utf8)) : new List<string>();
                foreach (Hit h in d.Value) {
                    string head = h.At + "\t" + h.Name + "\t" + h.Text + "\t"; int at = lines.FindLastIndex(delegate(string x) { return x.StartsWith(head, StringComparison.Ordinal); });
                    if (at >= 0) lines[at] = head + h.Count; else if (lines.Count < 5000) lines.Add(head + h.Count);
                }
                File.WriteAllText(f + ".tmp", string.Join("\n", lines) + "\n", Utf8);
                if (File.Exists(f)) File.Replace(f + ".tmp", f, null); else File.Move(f + ".tmp", f);
                foreach (Hit h in d.Value) h.Dirty = false;
            }
            foreach (string k in new List<string>(hits.Keys)) if (now - hits[k].At > 600000 && !hits[k].Dirty) hits.Remove(k);
            if (pruned == today || !Directory.Exists(ErrorDir)) return;
            pruned = today; string old = ThaiDay(now - LogDays * DayMs);
            foreach (string f in Directory.GetFiles(ErrorDir, "*.txt")) if (string.CompareOrdinal(Path.GetFileNameWithoutExtension(f), old) < 0) File.Delete(f);
        }
    }
    // ---- details of one player ----
    public static string SteamHost = "https://steamcommunity.com";                       // public profile pages, no key needed
    static readonly Dictionary<string, string[]> steamNames = new Dictionary<string, string[]>();      // steam id -> name or "", when to ask again. null = being asked
    /// <summary>The details written by Portkey_Status a moment ago, or null when that player is not online.</summary>
    static string PlayerJson(string key) {
        if (State == "off" || !Regex.IsMatch(key, @"\A[0-9a-f]{12}\z")) return null;
        string text; string file = Path.Combine(data, "web-people.txt");
        try { if ((DateTime.UtcNow - File.GetLastWriteTimeUtc(file)).TotalSeconds >= 20) return null; text = Utf8.GetString(ReadAll(file)); } catch { return null; }
        foreach (string line in text.Split('\n')) {
            string[] p = line.TrimEnd('\r').Split('\t'); if (p.Length != 3 || p[0] != key || !p[2].StartsWith("{") || !p[2].EndsWith("}")) continue;
            bool wait; string name = SteamName(p[1], out wait);
            return "{\"p\":" + p[2] + ",\"steam\":" + Q(name) + ",\"wait\":" + (wait ? "true" : "false") + "}";
        }
        return null;
    }
    /// <summary>Never waits for Steam: the page asks again and gets the name then.</summary>
    static string SteamName(string id, out bool wait) {
        wait = false; if (!Regex.IsMatch(id, @"\A7656\d{13}\z")) return "";
        string old = "";
        lock (gate) {
            string[] known; if (steamNames.TryGetValue(id, out known)) { if (known == null) { wait = true; return ""; } old = known[0]; if (Num(known[1]) > Now()) return old; }
            if (steamNames.Count > 1000) steamNames.Clear();
            steamNames[id] = null;
        }
        Background(delegate() {
            string name = "";
            try {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                HttpWebRequest q = (HttpWebRequest)WebRequest.Create(SteamHost + "/profiles/" + id + "?xml=1"); q.Timeout = q.ReadWriteTimeout = 10000; q.UserAgent = "start-server";
                using (WebResponse a = q.GetResponse()) using (StreamReader r = new StreamReader(a.GetResponseStream(), Utf8)) {
                    char[] part = new char[16384]; int n = r.ReadBlock(part, 0, part.Length);      // the name is at the top
                    name = Clean(Regex.Match(new string(part, 0, n), @"<steamID>\s*<!\[CDATA\[(.*?)\]\]>", RegexOptions.Singleline).Groups[1].Value, 64);
                }
            } catch { }
            lock (gate) steamNames[id] = new[] { name == "" ? old : name, (Now() + (name == "" ? 300000 : 3600000)).ToString() };
        });
        wait = old == ""; return old;
    }

    // { time, topic, name, text, small text, house, who, to whom, picture or nothing }
    static string[] GameRow(string line) { string[] p = line.Split('\t'); return (p.Length == 8 || p.Length == 9) && Num(p[0]) > 0 && Regex.IsMatch(p[1], @"^[a-z]+\.[a-z]+$") ? p : null; }
    /// <summary>One line of the chat history. [6] who, [7] house, [8] player name.</summary>
    static string[] ChatLogRow(string line) {
        string[] p = line.Split('\t'); if (p.Length != 8 || Num(p[0]) <= 0 || (p[4] != "cmd" && Array.IndexOf(ChatModes, p[4]) < 0)) return null;
        int cut = p[1].IndexOf('|');
        return new[] { p[0], "chat." + p[4], p[2], p[7], p[4] == "cmd" ? "" : p[5] + " ม. · ได้ยิน " + Num(p[6]) + " คน", cut < 0 ? "" : p[1].Substring(cut + 1), cut < 0 ? p[1] : p[1].Substring(0, cut), p[3] };
    }
    static string[] ErrorRow(string line) {
        string[] p = line.Split('\t'); if (p.Length != 4 || Num(p[0]) <= 0) return null;
        return new[] { p[0], "server.error", p[1], "ข้อผิดพลาดในสคริปต์", p[2] + (Num(p[3]) > 1 ? " · เกิด " + p[3] + " ครั้ง" : ""), "" };
    }
    /// <summary>One line of web-audit.log. The page turns the action into words. Announcements are in the game's own log.</summary>
    static string[] AuditRow(string line) {
        string[] p = line.Split('\t'); if (p.Length != 3 || Num(p[0]) <= 0 || p[2].StartsWith("announce")) return null;
        string w = p[2], k = w.StartsWith("auto:crash") ? "server.crash" : Regex.IsMatch(w, "^(update|db)") ? "server.update" : Regex.IsMatch(w, "^(auto:|restart|stop|start|cancel)") ? "server.power" : "server.web";
        string say = ""; foreach (string[] s in AuditWords) if (w.StartsWith(s[0])) { say = s[1]; break; }
        return new[] { p[0], k, p[1], w, "", "", say };
    }
    static readonly string[][] AuditWords = {      // only for searching
        new[] { "auto:crash", "เซิร์ฟเด้ง" }, new[] { "auto:", "รีเซิร์ฟ" }, new[] { "restart", "รีเซิร์ฟ" }, new[] { "stop", "ปิดเซิร์ฟ" }, new[] { "start", "เปิดเซิร์ฟ" }, new[] { "cancel", "ยกเลิกรี ปิดเซิร์ฟ" },
        new[] { "update", "อัปสคริปต์" }, new[] { "login", "เข้าเว็บ" }, new[] { "password", "ตั้งรหัสผ่าน" }, new[] { "> ", "พิมพ์คำสั่ง" }, new[] { "db", "Update Database" } };
    class LogPart { public long Len, Seen; public string Find; public List<string[]> Rows; }
    static readonly Dictionary<string, LogPart> logParts = new Dictionary<string, LogPart>();      // matching rows by file, read again only when the file has changed
    static readonly object logGate = new object();
    static List<string> LogFiles() {
        List<string> list = new List<string>(); string dir = Path.GetFullPath(Path.Combine(data, "..", "sixski-admin", "log"));
        foreach (string d in new[] { dir, ErrorDir }) try { foreach (string f in Directory.GetFiles(d, "*.txt")) if (Regex.IsMatch(Path.GetFileName(f), @"^(\d{4}-\d\d-\d\d|house)\.txt$")) list.Add(f); } catch { }
        foreach (string f in new[] { "web-audit.log", "web-audit.log.old" }) if (File.Exists(Path.Combine(data, f))) list.Add(Path.Combine(data, f));
        return list;
    }
    static List<string[]> LogRows(string file, string find, string[] who) {
        FileInfo i = new FileInfo(file); long len = i.Length ^ i.LastWriteTimeUtc.Ticks; LogPart part; string id = file + "|" + string.Join(",", who) + "|" + find;
        if (logParts.TryGetValue(id, out part) && part.Len == len) { part.Seen = Now(); return part.Rows; }
        string text; try { text = Utf8.GetString(ReadAll(file)); } catch { return part == null ? new List<string[]>() : part.Rows; }
        bool audits = Path.GetFileName(file).StartsWith("web-audit"), chats = Path.GetFileName(Path.GetDirectoryName(Path.GetDirectoryName(file))) == "Portkey_Chat", errors = Path.GetDirectoryName(file) == Path.GetFullPath(ErrorDir) || file.StartsWith(ErrorDir);
        part = new LogPart(); part.Len = len; part.Seen = Now(); part.Find = find + string.Join(",", who); part.Rows = new List<string[]>();
        string[] lines = text.Split('\n');
        for (int n = 0; n < lines.Length - 1; n++) {      // the last piece is a line that is still being written, or empty
            string line = lines[n].TrimEnd('\r'); string[] p = audits ? AuditRow(line) : errors ? ErrorRow(line) : chats ? ChatLogRow(line) : GameRow(line);
            if (p == null) continue;
            if (who.Length > 0 && (audits || errors || (Array.IndexOf(who, p[6]) < 0 && (chats || Array.IndexOf(who, p[7]) < 0)))) continue;
            if (find != "" && p[2].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0 && p[3].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0 && p[4].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0 && (!audits || p[6].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0) && (!chats || p[7].IndexOf(find, StringComparison.OrdinalIgnoreCase) < 0)) continue;
            part.Rows.Add(p);
        }
        logParts[id] = part; return part.Rows;
    }
    /// <summary>body: "how many\ntopic (admin.give), group (admin) or empty\nstamp of the last answer or empty\ndays, 0 = all\nsearch text\nonly these people (c12,account) or nothing". Newest first, with how many each topic has.</summary>
    static string ServerLogJson(string body, bool chat) {
        string[] part = body.Split(new[] { '\n' }, 6); int max, days; string only = part.Length == 6 ? part[5] : "";
        if (part.Length < 5 || !Regex.IsMatch(only, @"\A([\w:-]{1,60}(,[\w:-]{1,60})?)?\z") || !int.TryParse(part[0], out max) || max < 1 || max > 3000 || !Regex.IsMatch(part[1], @"^([a-z]+(\.[a-z]+)?)?$") || !int.TryParse(part[3], out days) || days < 0 || days > 400) return null;
        string[] who = only == "" ? new string[0] : only.Split(',');
        string find = Clean(part[4], 100), today = ThaiDay(Now()); long since = 0;
        if (days > 0) since = (long)(DateTime.ParseExact(today, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal).AddDays(1 - days) - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds - 7 * 3600000L;
        List<string> files = LogFiles(); if (chat) files.AddRange(ChatFiles()); StringBuilder mark = new StringBuilder(today);
        foreach (string f in files) try { FileInfo i = new FileInfo(f); mark.Append('|').Append(Path.GetFileName(f)).Append(i.Length).Append(':').Append(i.LastWriteTimeUtc.Ticks); } catch { }
        string stamp = Hash(mark.ToString()).Substring(0, 16); if (part[2] == stamp) return "{\"same\":true}";
        SortedDictionary<string, int> counts = new SortedDictionary<string, int>(StringComparer.Ordinal); List<string[]> rows = new List<string[]>(); int all = 0;
        lock (logGate) {
            foreach (string f in files) {
                string day = Path.GetFileNameWithoutExtension(f);
                if (since > 0 && day.Length == 10 && char.IsDigit(day[0]) && string.CompareOrdinal(day, ThaiDay(since)) < 0) continue;
                List<string[]> some; try { some = LogRows(f, find, who); } catch { continue; }
                foreach (string[] p in some) {
                    if (Num(p[0]) < since) continue;
                    int c; counts.TryGetValue(p[1], out c); counts[p[1]] = c + 1;
                    if (part[1] == "" || p[1] == part[1] || p[1].StartsWith(part[1] + ".", StringComparison.Ordinal)) { rows.Add(p); all++; }
                }
            }
            foreach (string k in new List<string>(logParts.Keys)) if (Now() - logParts[k].Seen > (logParts[k].Find == "" ? 120000 : 20000)) logParts.Remove(k);      // nobody is looking any more
        }
        // newest first; rows of one moment keep the order they were written in
        int[] order = new int[rows.Count]; long[] keys = new long[rows.Count];
        for (int i = 0; i < order.Length; i++) { order[i] = i; keys[i] = Num(rows[i][0]); }
        Array.Sort(order, delegate(int a, int b2) { int c = keys[b2].CompareTo(keys[a]); return c != 0 ? c : b2.CompareTo(a); });
        StringBuilder b = new StringBuilder("{\"stamp\":").Append(Q(stamp)).Append(",\"more\":").Append(all > max ? "true" : "false").Append(",\"counts\":{"); int m = 0;
        foreach (KeyValuePair<string, int> c in counts) b.Append(m++ > 0 ? "," : "").Append(Q(c.Key)).Append(':').Append(c.Value);
        b.Append("},\"rows\":[");
        for (int i = 0; i < Math.Min(max, order.Length); i++) {
            string[] p = rows[order[i]];
            b.Append(i > 0 ? "," : "").Append("[").Append(Num(p[0])).Append(",").Append(Q(p[1])).Append(",").Append(Q(p[2])).Append(",").Append(Q(p[3])).Append(",").Append(Q(p[4])).Append(",").Append(Q(p[5])).Append(p.Length == 9 ? "," + Q(p[8]) : "").Append("]");
        }
        return b.Append("]}").ToString();
    }

    // ---- http ----
    class Req { public string Method, Path, Query, Body; public Dictionary<string, string> Head = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); }
    static Req ReadRequest(NetworkStream s) {
        byte[] buf = new byte[MaxHead + MaxNews]; int n = 0, end = -1;
        DateTime until = DateTime.UtcNow.AddSeconds(10);
        while (end < 0) {
            if (n >= MaxHead || DateTime.UtcNow > until) return null;
            int got = s.Read(buf, n, MaxHead - n); if (got <= 0) return null;
            int from = Math.Max(0, n - 3); n += got;
            for (int i = from; i + 3 < n; i++) if (buf[i] == 13 && buf[i + 1] == 10 && buf[i + 2] == 13 && buf[i + 3] == 10) { end = i + 4; break; }
        }
        string[] lines = Encoding.ASCII.GetString(buf, 0, end).Split(new[] { "\r\n" }, StringSplitOptions.None);
        string[] first = lines[0].Split(' '); if (first.Length != 3) return null;
        Req q = new Req(); q.Method = first[0];
        int mark = first[1].IndexOf('?');
        q.Path = mark < 0 ? first[1] : first[1].Substring(0, mark); q.Query = mark < 0 ? "" : first[1].Substring(mark + 1);
        for (int i = 1; i < lines.Length; i++) { int c = lines[i].IndexOf(':'); if (c > 0) q.Head[lines[i].Substring(0, c).Trim()] = lines[i].Substring(c + 1).Trim(); }
        if (q.Head.ContainsKey("Transfer-Encoding")) return null;
        long len = q.Head.ContainsKey("Content-Length") ? Num(q.Head["Content-Length"]) : 0;
        if (len < 0 || len > (q.Path == "/api/announce" ? MaxNews : MaxBody)) return null;
        while (n < end + len) { if (DateTime.UtcNow > until) return null; int got = s.Read(buf, n, end + (int)len - n); if (got <= 0) return null; n += got; }
        q.Body = Utf8.GetString(buf, end, (int)len);
        return q;
    }
    static void Send(NetworkStream s, int code, string type, byte[] body, string extra) {
        string head = "HTTP/1.1 " + code + (code == 200 ? " OK" : " Error") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length +
            "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nX-Robots-Tag: noindex" +
            "\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n" + extra + "\r\n";
        byte[] h = Encoding.ASCII.GetBytes(head); s.Write(h, 0, h.Length); s.Write(body, 0, body.Length); s.Flush();
    }
    static void Json(NetworkStream s, int code, string json, string extra = "") { Send(s, code, "application/json; charset=utf-8", Utf8.GetBytes(json), extra); }
    static void Error(NetworkStream s, int code, string why) { Json(s, code, "{\"error\":" + Q(why) + "}"); }
    static string Q(string s) {
        StringBuilder b = new StringBuilder("\"");
        foreach (char c in s ?? "") {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 32 || c == '\u2028' || c == '\u2029' || c == '\ufffd') b.Append("\\u").Append(((int)c).ToString("x4"));
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }

    /// <summary>Lists for finder.html: poses and props of the game, and what the admins confirmed or named so far.</summary>
    static void Finder(NetworkStream s, Req q) {
        string emote = "Portkey_Emote", bag = "Portkey_Bag", type = "application/json; charset=utf-8"; string[] files;      // the first one that exists
        switch (q.Query) {
            case "anims": files = new[] { Path.Combine(repo, emote, "gamedata", "anims.tsv") }; type = "text/plain; charset=utf-8"; break;
            case "props": files = new[] { Path.Combine(repo, bag, "gamedata", "props.tsv") }; type = "text/plain; charset=utf-8"; break;
            case "library": files = new[] { Path.Combine(data, "..", bag, "library.json"), Path.Combine(repo, bag, "defaults", "library.json") }; break;
            case "emotes": files = new[] { Path.Combine(data, "..", emote, "emotes.json"), Path.Combine(repo, emote, "defaults", "emotes.json") }; break;
            case "posebook": case "posenotes": files = new[] { Path.Combine(data, "..", emote, q.Query + ".json") }; break;
            case "propnotes": files = new[] { Path.Combine(data, "..", bag, "propnotes.json") }; break;
            default: Error(s, 404, "missing"); return;
        }
        byte[] body = null;
        foreach (string f in files) if (body == null) try { body = ReadAll(f); } catch { }
        if (body == null) { if (type.StartsWith("text")) { Error(s, 404, "missing"); return; } body = Utf8.GetBytes("{}"); }      // nothing confirmed yet
        if (q.Query.EndsWith("notes")) body = Utf8.GetBytes(Regex.Replace(Utf8.GetString(body), ",\\s*\"byId\"\\s*:\\s*\"[^\"]*\"", ""));      // account numbers stay here
        string zip; if (!q.Head.TryGetValue("Accept-Encoding", out zip) || zip.IndexOf("gzip", StringComparison.OrdinalIgnoreCase) < 0) { Send(s, 200, type, body, ""); return; }
        MemoryStream m = new MemoryStream(); using (GZipStream g = new GZipStream(m, CompressionMode.Compress, true)) g.Write(body, 0, body.Length);
        Send(s, 200, type, m.ToArray(), "Content-Encoding: gzip\r\n");
    }

    static void Serve(TcpClient c) {
        c.ReceiveTimeout = c.SendTimeout = 10000;
        NetworkStream s = c.GetStream();
        Req q = ReadRequest(s); if (q == null) return;
        string[] page;
        if (q.Method == "GET" && pages.TryGetValue(q.Path, out page)) {
            byte[] body; try { body = ReadAll(page[0]); } catch { Error(s, 404, "missing"); return; }
            Send(s, 200, page[1], body, ""); return;
        }
        if (!q.Path.StartsWith("/api/")) { Error(s, 404, "missing"); return; }
        // only our own page can send this header, so another site cannot press buttons for a logged in admin
        // (a picture in the page cannot send it; it only reads, and the login cookie is SameSite=Strict)
        bool picture = q.Method == "GET" && q.Path == "/api/logimg";
        if (!picture && !q.Head.ContainsKey("X-Pk")) { Error(s, 400, "header"); return; }
        bool post = q.Method == "POST";

        if (post && q.Path == "/api/login") {
            string ip; if (!q.Head.TryGetValue("X-Forwarded-For", out ip)) ip = "local";
            string account, why; int cut = q.Body.IndexOf('\n');       // "123456" or "user name\npassword"
            if (cut < 0) why = TakeCode(q.Body.Trim(), Clean(ip, 60), out account);
            else why = CheckPassword(q.Body.Substring(0, cut).Trim(), q.Body.Substring(cut + 1), Clean(ip, 60), out account);
            if (why != null) { Error(s, why == "slow" ? 429 : 403, why); return; }
            string[] a = AccessOf(account); if (a == null) { Error(s, 403, "rights"); return; }
            string token = NewToken();
            lock (gate) {
                foreach (string k in new List<string>(sessions.Keys)) if (Num(sessions[k][2]) < Now()) sessions.Remove(k);
                string id = Hash(token); sessions[id] = new[] { id, account, (Now() + SessionDays * DayMs).ToString() }; SaveSessions();
            }
            Audit(a[1], "login");
            Json(s, 200, "{}", Cookie(token, SessionDays * 86400)); return;
        }

        string session = null; string[] me = null;
        string cookies; if (q.Head.TryGetValue("Cookie", out cookies)) {
            Match m = Regex.Match(cookies, @"(?:^|;\s*)pk=([0-9a-f]{64})(?:;|$)");
            if (m.Success) {
                string id = Hash(m.Groups[1].Value); string[] row;
                lock (gate) { if (sessions.TryGetValue(id, out row) && Num(row[2]) > Now()) session = id; else row = null; }
                if (row != null) me = AccessOf(row[1]);
            }
        }
        if (session == null) { Error(s, 401, "login"); return; }
        if (post && q.Path == "/api/logout") { lock (gate) { sessions.Remove(session); SaveSessions(); } Json(s, 200, "{}", Cookie("", 0)); return; }
        if (me == null) { Error(s, 403, "rights"); return; }
        bool power = me[2].IndexOf('p') >= 0, cmd = me[2].IndexOf('c') >= 0, update = me[2].IndexOf('u') >= 0, bas = me[2].IndexOf('b') >= 0, news = me[2].IndexOf('a') >= 0, chat = me[2].IndexOf('h') >= 0, slog = me[2].IndexOf('l') >= 0, info = me[2].IndexOf('i') >= 0;

        if (q.Method == "GET" && q.Path == "/api/finder") { Finder(s, q); return; }
        if (q.Method == "GET" && q.Path == "/api/state") { Json(s, 200, StateJson(me, power, cmd, update, bas, news, chat, slog, info, q.Query)); return; }
        if (post && q.Path == "/api/password") {
            int cut = q.Body.IndexOf('\n'); if (cut < 0) { Error(s, 400, "empty"); return; }
            string why = SetPassword(me[0], session, q.Body.Substring(0, cut).Trim(), q.Body.Substring(cut + 1));
            if (why != null) { Error(s, 400, why); return; }
            Audit(me[1], "password"); Json(s, 200, "{}"); return;
        }
        if (post && q.Path == "/api/update") {
            if (!update) { Error(s, 403, "rights"); return; }
            lock (gate) { if (updating) { Error(s, 409, "busy"); return; } updating = checking = true; }
            Background(delegate() { try { Check(); } finally { lock (gate) updating = checking = false; } });
            Json(s, 200, "{}"); return;
        }
        if (post && q.Path == "/api/apply") {
            if (!update) { Error(s, 403, "rights"); return; }
            bool on = State == "on"; if (!on && State != "off") { Error(s, 409, "state"); return; }
            string which = q.Body.Trim(); bool any = false;
            lock (gate) {
                if (updating) { Error(s, 409, "busy"); return; }
                foreach (string[] p in pending.Values) any |= (p[4] == "find" || (on && p[4] != "ok")) && (which == "*" || which == p[0]);
                if (!any) { Error(s, 400, "what"); return; }
                updating = true;
            }
            Audit(me[1], which == "*" ? "update" : "update " + which);
            Background(delegate() { try { Install(which, me[1]); } finally { lock (gate) updating = false; } });
            Json(s, 200, "{}"); return;
        }
        if (post && q.Path == "/api/announce") {
            if (!news) { Error(s, 403, "rights"); return; }
            string why = Announce(me, q.Body); if (why != null) { Error(s, why == "off" || why == "noone" || why == "slow" ? 409 : 400, why); return; }
            Json(s, 200, "{}"); return;
        }
        if (post && q.Path == "/api/chat") {
            if (!chat) { Error(s, 403, "rights"); return; }
            string found = ChatJson(q.Body); if (found == null) Error(s, 400, "what"); else Json(s, 200, found); return;
        }
        if (post && q.Path == "/api/log") {
            if (!slog) { Error(s, 403, "rights"); return; }
            string found = ServerLogJson(q.Body, chat); if (found == null) Error(s, 400, "what"); else Json(s, 200, found); return;
        }
        if (post && q.Path == "/api/player") {
            if (!info) { Error(s, 403, "rights"); return; }
            string found = PlayerJson(q.Body.Trim()); if (found == null) Error(s, 404, "gone"); else Json(s, 200, found); return;
        }
        if (picture) {      // copies of notice board pictures, written by sixski-admin
            if (!slog) { Error(s, 403, "rights"); return; }
            if (!Regex.IsMatch(q.Query, @"\A[a-z0-9]{1,30}-[a-z0-9]{1,12}-(full|thumb)\z")) { Error(s, 400, "what"); return; }
            byte[] body; try { body = ReadAll(Path.GetFullPath(Path.Combine(data, "..", "sixski-admin", "log", "img", q.Query + ".jpg"))); } catch { Error(s, 404, "missing"); return; }
            Send(s, 200, "image/jpeg", body, ""); return;
        }
        if (post && q.Path == "/api/base") { if (bas) BaseRequest(s, me, q.Body); else Error(s, 403, "rights"); return; }
        if (post && q.Path == "/api/cmd") {
            if (!cmd) { Error(s, 403, "rights"); return; }
            string text = Clean(q.Body, 400);
            if (text == "") { Error(s, 400, "empty"); return; }
            if (State != "on" && State != "pending") { Error(s, 409, "state"); return; }
            if (commands.Count > 20) { Error(s, 429, "slow"); return; }
            Audit(me[1], "> " + text); commands.Enqueue(text); Json(s, 200, "{}"); return;
        }
        if (post && q.Path == "/api/power") {
            if (!power) { Error(s, 403, "rights"); return; }
            // "restart\n5\nreason": a reason is required, it only goes to the history
            string[] part = q.Body.Split(new[] { '\n' }, 3);
            string what = part[0].Trim(), mins = part.Length > 1 ? part[1].Trim() : "0", why = part.Length > 2 ? Clean(part[2], 120) : "";
            if (mins == "") mins = "0";
            bool timed = what == "stop" || what == "restart";
            if ((!timed && what != "start" && what != "cancel") || Array.IndexOf(Minutes, mins) < 0) { Error(s, 400, "what"); return; }
            if (timed && why == "") { Error(s, 400, "why"); return; }
            if (timed && PlanWaiting()) { Error(s, 409, "plan"); return; }
            lock (gate) {
                bool ok = what == "start" ? State == "off" : what == "cancel" ? State == "on" || State == "pending" : State == "on";
                if (!ok || powers.Count > 0) { Error(s, 409, "state"); return; }
                powers.Enqueue(new[] { what, me[1], timed ? mins : "0", timed ? why : "" });
            }
            Audit(me[1], !timed ? what : what + (mins == "0" ? "" : " " + mins) + (why == "" ? "" : ": " + why)); Json(s, 200, "{}"); return;
        }
        Error(s, 404, "missing");
    }
    static readonly string[] Minutes = { "0", "1", "3", "5", "10", "15" };
    // Portkey_Status writes the running plan (asked in the game or here) into web-live.json
    static bool PlanWaiting() {
        try {
            string f = Path.Combine(data, "web-live.json");
            return (DateTime.UtcNow - File.GetLastWriteTimeUtc(f)).TotalSeconds < 20 && Regex.IsMatch(Utf8.GetString(ReadAll(f)), "\"plan\":\\{\"kind\"");
        } catch { return false; }
    }
    static string Cookie(string v, int age) { return "Set-Cookie: pk=" + v + "; Path=/; Max-Age=" + age + "; HttpOnly; Secure; SameSite=Strict\r\n"; }

    static string StateJson(string[] me, bool power, bool cmd, bool update, bool bas, bool news, bool chat, bool slog, bool info, string query) {
        string live = "null", state = State;
        try {
            string f = Path.Combine(data, "web-live.json");
            if (state != "off" && (DateTime.UtcNow - File.GetLastWriteTimeUtc(f)).TotalSeconds < 20) { string t = Utf8.GetString(ReadAll(f)).Trim(); if (t.StartsWith("{") && t.EndsWith("}")) live = t; }
        } catch { }
        StringBuilder b = new StringBuilder();
        b.Append("{\"name\":").Append(Q(me[1])).Append(",\"power\":").Append(power ? "true" : "false").Append(",\"cmd\":").Append(cmd ? "true" : "false")
            .Append(",\"state\":").Append(Q(state)).Append(",\"up\":").Append(state == "off" ? 0 : Math.Max(0, (Now() - StartedAt) / 1000)).Append(",\"live\":").Append(live).Append(",\"audit\":[");
        lock (gate) for (int i = audit.Count - 1, n = 0; i >= 0; i--, n++) b.Append(n > 0 ? "," : "").Append("[").Append(Num(audit[i][0])).Append(",").Append(Q(audit[i][1])).Append(",").Append(Q(audit[i][2])).Append("]");
        b.Append("]");
        lock (gate) b.Append(",\"ver\":").Append(Q(bCur)).Append(",\"ann\":").Append(news ? "true" : "false");
        if (bas) BaseJson(b);
        if (chat) b.Append(",\"chat\":{\"last\":").Append(Q(ChatLast())).Append("}");
        if (slog) b.Append(",\"slog\":true");
        if (slog && chat) b.Append(",\"clog\":true");
        if (info) b.Append(",\"info\":true");
        b.Append(",\"web\":").Append(Q(Regex.Match(Manifest("Portkey_Status"), "\"version\"\\s*:\\s*\"([\\d.]{1,20})\"").Groups[1].Value));
        lock (gate) { string[] l; b.Append(",\"login\":").Append(Q(logins.TryGetValue(me[0], out l) ? l[1] : "")); }
        if (update) lock (gate) {
            b.Append(",\"update\":{\"busy\":").Append(updating ? "true" : "false").Append(",\"pick\":true,\"checking\":").Append(checking ? "true" : "false").Append(",\"at\":").Append(updatedAt).Append(",\"error\":").Append(Q(updateError))
                .Append(",\"stale\":").Append(CodeStamp() != loaded ? "true" : "false").Append(",\"failed\":[");
            for (int i = 0; i < updateFailed.Count; i++) b.Append(i > 0 ? "," : "").Append(Q(updateFailed[i]));
            b.Append("],\"pending\":["); int n = 0;
            foreach (string[] p in pending.Values) b.Append(n++ > 0 ? "," : "").Append("[").Append(Q(p[0])).Append(",").Append(Q(p[1])).Append(",").Append(Q(p[2])).Append(",").Append(Q(p[3])).Append(",").Append(Q(p[4])).Append(",").Append(Q(p[5])).Append(",").Append(Q(p[6])).Append("]");
            b.Append("]}");
        }
        b.Append(",\"log\":");
        Match m = Regex.Match(query, @"(?:^|&)pos=(\d{1,15})(?:&|$)");
        LogJson(b, m.Success ? Num(m.Groups[1].Value) : -1, Regex.IsMatch(query, @"(?:^|&)all=1(?:&|$)"));
        return b.Append("}").ToString();
    }
    // The server prints the same lines to its window and to this file.
    static void LogJson(StringBuilder b, long pos, bool all) {
        try {
            using (FileStream f = new FileStream(logFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) {
                long len = f.Length; bool fresh = pos < 0 || pos > len || len - pos > ChunkBytes;
                long from = fresh ? Math.Max(0, len - TailBytes) : pos;
                byte[] buf = new byte[len - from]; f.Seek(from, SeekOrigin.Begin);
                int n = 0, got; while (n < buf.Length && (got = f.Read(buf, n, buf.Length - n)) > 0) n += got;
                int start = 0, end = n; while (end > 0 && buf[end - 1] != 10) end--;          // whole lines only
                if (fresh && from > 0) { while (start < end && buf[start] != 10) start++; if (start < end) start++; }
                string text = Regex.Replace(Utf8.GetString(buf, start, end - start), "\u001b\\[[0-9;?]*[A-Za-z]|\r", "");
                if (!all) text = Regex.Replace(text, @"^\[[^\]\n]*\] \[[^\]\n]*\] \[(?:debug|trace)\][^\n]*\n", "", RegexOptions.Multiline);
                if (fresh && text.Length > TailChars) text = text.Substring(text.IndexOf('\n', text.Length - TailChars) + 1);
                b.Append("{\"pos\":").Append(from + end).Append(",\"fresh\":").Append(fresh ? "true" : "false").Append(",\"text\":").Append(Q(text)).Append("}");
            }
        } catch { b.Append("null"); }
    }
}
