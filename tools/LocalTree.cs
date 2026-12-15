// Windows fallback when the browser restricts cameras on file: pages.
// Only one file is served. This is never a general-purpose directory server.
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

class LocalTree {
    static bool Send(TcpClient client, string host, string route, string page) {
        using (client) {
            client.ReceiveTimeout = 2000;
            client.SendTimeout = 10000;
            NetworkStream stream = client.GetStream();
            var header = new StringBuilder();
            while (header.Length < 16384) {
                int b = stream.ReadByte();
                if (b < 0) return false;
                header.Append((char)b);
                if (b == 10 && header.Length >= 4 && header[header.Length - 3] == '\n') break;
            }
            string[] lines = header.ToString().Split(new string[]{"\r\n"}, StringSplitOptions.None);
            bool allowed = lines[0] == "GET " + route + " HTTP/1.1"
                && Array.Exists(lines, line => string.Equals(line.Trim(), "Host: " + host, StringComparison.OrdinalIgnoreCase));
            if (!allowed) {
                var denied = Encoding.ASCII.GetBytes("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
                stream.Write(denied,0,denied.Length);
                return false;
            }
            using (var input = File.OpenRead(page)) {
                string headerText = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n"
                    + "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\n"
                    + "X-Content-Type-Options: nosniff\r\nContent-Length: " + input.Length + "\r\nConnection: close\r\n\r\n";
                byte[] response = Encoding.ASCII.GetBytes(headerText);
                stream.Write(response,0,response.Length);
                input.CopyTo(stream);
            }
            return true;
        }
    }

    [STAThread]
    static int Main(string[] args) {
        bool test = args.Length == 1 && args[0] == "--test";
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string page = Path.Combine(dir, "Christmas.html");
        var listener = new TcpListener(IPAddress.Loopback,0);
        try {
            if (!File.Exists(page)) throw new FileNotFoundException("请先完整解压，确认 Christmas.html 和启动器在同一文件夹。");
            listener.Start();
            string host = "127.0.0.1:" + ((IPEndPoint)listener.LocalEndpoint).Port;
            string route = "/" + Guid.NewGuid().ToString("N") + "/tree";
            string url = "http://" + host + route;
            if (test) Console.WriteLine(url);
            else Process.Start(new ProcessStartInfo(url) {UseShellExecute = true});
            var clock = Stopwatch.StartNew();
            // The complete page is self-contained after the response. No background service is needed.
            while (clock.Elapsed.TotalSeconds < 90) {
                if (!listener.Pending()) {Thread.Sleep(35);continue;}
                try {
                    if (Send(listener.AcceptTcpClient(),host,route,page)) return 0;
                } catch(IOException) { /* The browser may drop a speculative connection. */ }
            }
            throw new TimeoutException("浏览器没有打开页面，请直接使用 Edge 或 Chrome 打开 Christmas.html。");
        } catch(Exception e) {
            if (test) Console.Error.WriteLine(e.Message);
            else MessageBox.Show(e.Message,"圣诞树",MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 1;
        } finally {
            listener.Stop();
        }
    }
}
