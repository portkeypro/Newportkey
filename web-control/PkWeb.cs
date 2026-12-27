// Web control panel. Compiled and hosted by start-server.ps1 (Windows PowerShell 5.1 = C# 5 only).
// Listens on 127.0.0.1 only; Tailscale Funnel (setup-web.bat) puts it on the internet with HTTPS.
// Files in data\Portkey_Status (tab separated, one entry per line):
//   web-codes.txt     code, account, expiry ms         written by the resource (/webcode in the game chat)
//   web-access.txt    account, name, rights (v p c u)   written by the resource from the ranks in sixski-admin
//   web-live.json     players online                   written by the resource, passed on as it is
//   web-sessions.txt  sha256(token), account, expiry   written here
//   web-logins.txt    account, user name, salt, PBKDF2 hash, rounds   written here (own passwords)
//   web-audit.log     time ms, name, action            written here
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

public static class PkWeb {
    const long DayMs = 86400000L;
    const int SessionDays = 30, MaxClients = 64, MaxHead = 16384, MaxBody = 2048, TailBytes = 400000, ChunkBytes = 500000, TailChars = 60000;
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
    /// <summary>{ "restart" | "stop" | "start", name } or null</summary>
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
            { "/pridi.css", new[] { Path.Combine(repoDir, "sixski-admin", "ui", "pridi.css"), "text/css; charset=utf-8" } },
            { "/icon.png", new[] { Path.Combine(repoDir, "docs", "join", "icon.png"), "image/png" } },
        };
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
    public static void Audit(string who, string what) {
        string[] r = { Now().ToString(), Clean(who, 60), Clean(what, 300) };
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
        foreach (string f in new[] { "start-server.ps1", Path.Combine("web-control", "PkWeb.cs") }) try { s += Hash(Encoding.UTF8.GetString(ReadAll(Path.Combine(repo, f)))); } catch { }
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

    // ---- http ----
    class Req { public string Method, Path, Query, Body; public Dictionary<string, string> Head = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase); }
    static Req ReadRequest(NetworkStream s) {
        byte[] buf = new byte[MaxHead + MaxBody]; int n = 0, end = -1;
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
        if (len < 0 || len > MaxBody) return null;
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
        if (!q.Head.ContainsKey("X-Pk")) { Error(s, 400, "header"); return; }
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
        bool power = me[2].IndexOf('p') >= 0, cmd = me[2].IndexOf('c') >= 0, update = me[2].IndexOf('u') >= 0;

        if (q.Method == "GET" && q.Path == "/api/state") { Json(s, 200, StateJson(me, power, cmd, update, q.Query)); return; }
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
            // "restart\n5\nreason": minutes and reason are optional, the reason only goes to the history
            string[] part = q.Body.Split(new[] { '\n' }, 3);
            string what = part[0].Trim(), mins = part.Length > 1 ? part[1].Trim() : "0", why = part.Length > 2 ? Clean(part[2], 120) : "";
            if (mins == "") mins = "0";
            bool timed = what == "stop" || what == "restart";
            if ((!timed && what != "start" && what != "cancel") || Array.IndexOf(Minutes, mins) < 0) { Error(s, 400, "what"); return; }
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

    static string StateJson(string[] me, bool power, bool cmd, bool update, string query) {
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
