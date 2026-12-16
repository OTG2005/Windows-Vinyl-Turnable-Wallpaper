using System.Net;
using System.Text;
using System.Text.Json;

namespace TeaVinylFields;

public sealed class LocalBridgeServer : IDisposable
{
    private readonly HttpListener _listener = new();
    private readonly CancellationTokenSource _cts = new();
    private readonly List<StreamWriter> _sseClients = new();
    private readonly object _clientsLock = new();
    private Func<object> _getStatePayload;
    private Func<string, string?, Task> _handleControlAsync;

    public string BaseUrl { get; } = "http://localhost:47824/";
    public bool IsListening { get; private set; }

    public LocalBridgeServer(
        Func<object> getStatePayload,
        Func<string, string?, Task> handleControlAsync)
    {
        _getStatePayload = getStatePayload;
        _handleControlAsync = handleControlAsync;
    }

    public void Start()
    {
        try
        {
            _listener.Prefixes.Add(BaseUrl);
            _listener.Start();
            IsListening = true;
            _ = AcceptLoopAsync(_cts.Token);
        }
        catch
        {
            IsListening = false;
        }
    }

    private async Task AcceptLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested && _listener.IsListening)
        {
            try
            {
                var ctx = await _listener.GetContextAsync();
                _ = HandleRequestAsync(ctx, ct);
            }
            catch
            {
                if (ct.IsCancellationRequested) break;
            }
        }
    }

    private async Task HandleRequestAsync(HttpListenerContext ctx, CancellationToken ct)
    {
        var req = ctx.Request;
        var res = ctx.Response;
        res.Headers["Access-Control-Allow-Origin"] = "*";
        res.Headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
        res.Headers["Access-Control-Allow-Headers"] = "Content-Type";

        if (req.HttpMethod == "OPTIONS")
        {
            res.StatusCode = 204;
            res.Close();
            return;
        }

        string path = req.Url?.AbsolutePath ?? "/";

        if (path == "/api/state" && req.HttpMethod == "GET")
        {
            var json = JsonSerializer.Serialize(_getStatePayload());
            var bytes = Encoding.UTF8.GetBytes(json);
            res.ContentType = "application/json; charset=utf-8";
            res.ContentLength64 = bytes.Length;
            await res.OutputStream.WriteAsync(bytes, ct);
            res.Close();
            return;
        }

        if (path == "/api/control" && req.HttpMethod == "POST")
        {
            using var reader = new StreamReader(req.InputStream, Encoding.UTF8);
            string body = await reader.ReadToEndAsync(ct);
            try
            {
                using var doc = JsonDocument.Parse(body);
                string type = doc.RootElement.TryGetProperty("type", out var tEl) ? tEl.GetString() ?? "" : "";
                string? action = doc.RootElement.TryGetProperty("action", out var aEl) ? aEl.GetString() : null;
                await _handleControlAsync(type, action);
            }
            catch
            {
                // Ignore malformed JSON control
            }
            var ok = Encoding.UTF8.GetBytes("{\"ok\":true}");
            res.ContentType = "application/json";
            res.ContentLength64 = ok.Length;
            await res.OutputStream.WriteAsync(ok, ct);
            res.Close();
            return;
        }

        if (path == "/api/events" && req.HttpMethod == "GET")
        {
            res.ContentType = "text/event-stream; charset=utf-8";
            res.Headers["Cache-Control"] = "no-cache";
            var writer = new StreamWriter(res.OutputStream, new UTF8Encoding(false)) { AutoFlush = true };

            var initial = JsonSerializer.Serialize(new { type = "state", data = _getStatePayload() });
            // Send flattened state payload
            var stateJson = JsonSerializer.Serialize(_getStatePayload());
            await writer.WriteAsync($"data: {{\"type\":\"state\",\"media\":{JsonSerializer.Serialize(GetProp(_getStatePayload(), "media"))},\"settings\":{JsonSerializer.Serialize(GetProp(_getStatePayload(), "settings"))}}}\n\n");

            lock (_clientsLock) _sseClients.Add(writer);
            try
            {
                while (!ct.IsCancellationRequested)
                {
                    await Task.Delay(15000, ct);
                    await writer.WriteAsync(": ping\n\n");
                }
            }
            catch
            {
                // Client disconnected
            }
            finally
            {
                lock (_clientsLock) _sseClients.Remove(writer);
                try { writer.Dispose(); } catch { }
                try { res.Close(); } catch { }
            }
            return;
        }

        res.StatusCode = 404;
        res.Close();
    }

    private static object? GetProp(object obj, string name) =>
        obj.GetType().GetProperty(name)?.GetValue(obj);

    public void BroadcastEvent(string jsonPayload)
    {
        List<StreamWriter> snapshot;
        lock (_clientsLock)
        {
            if (_sseClients.Count == 0) return;
            snapshot = new List<StreamWriter>(_sseClients);
        }

        string line = $"data: {jsonPayload}\n\n";
        var dead = new List<StreamWriter>();
        foreach (var w in snapshot)
        {
            try
            {
                w.Write(line);
                w.Flush();
            }
            catch
            {
                dead.Add(w);
            }
        }
        if (dead.Count > 0)
        {
            lock (_clientsLock)
            {
                foreach (var d in dead) _sseClients.Remove(d);
            }
        }
    }

    public void Dispose()
    {
        _cts.Cancel();
        try { _listener.Stop(); } catch { }
        try { _listener.Close(); } catch { }
        _cts.Dispose();
    }
}
