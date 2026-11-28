using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Windows.Media.Control;
using Windows.Storage.Streams;
using Windows.UI.Notifications;
using Windows.UI.Notifications.Management;

namespace WinBridge
{
    #region CoreAudio COM Interop
    internal enum EDataFlow
    {
        eRender = 0,
        eCapture = 1,
        eAll = 2
    }

    internal enum ERole
    {
        eConsole = 0,
        eMultimedia = 1,
        eCommunications = 2
    }

    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    internal class MMDeviceEnumeratorComObject { }

    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(EDataFlow dataFlow, int dwStateMask, out IntPtr ppDevices);
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppEndpoint);
    }

    [Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IMMDevice
    {
        int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IAudioEndpointVolume
    {
        int RegisterControlChangeNotify(IntPtr pNotify);
        int UnregisterControlChangeNotify(IntPtr pNotify);
        int GetChannelCount(out int pnChannelCount);
        int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
        int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
        int GetMasterVolumeLevel(out float pfLevelDB);
        int GetMasterVolumeLevelScalar(out float pfLevel);
        int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
        int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
        int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
        int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
        int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
        int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
    }
    #endregion

    #region Win32 Fullscreen Detection
    internal static class Win32
    {
        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
        public struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        public static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

        [DllImport("user32.dll")]
        public static extern bool IsZoomed(IntPtr hWnd);

        public static bool IsForegroundMaximized()
        {
            try
            {
                IntPtr hwnd = GetForegroundWindow();
                if (hwnd == IntPtr.Zero) return false;
                var sb = new StringBuilder(128);
                GetClassName(hwnd, sb, sb.Capacity);
                string cls = sb.ToString();
                if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd")
                    return false;
                return IsZoomed(hwnd);
            }
            catch
            {
                return false;
            }
        }

        public static bool IsForegroundFullscreen()
        {
            try
            {
                IntPtr hwnd = GetForegroundWindow();
                if (hwnd == IntPtr.Zero) return false;

                var sb = new StringBuilder(128);
                GetClassName(hwnd, sb, sb.Capacity);
                string cls = sb.ToString();
                if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd")
                    return false;

                if (!GetWindowRect(hwnd, out RECT winRect)) return false;

                IntPtr hMon = MonitorFromWindow(hwnd, 2); // MONITOR_DEFAULTTONEAREST
                if (hMon == IntPtr.Zero) return false;

                var mi = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
                if (!GetMonitorInfo(hMon, ref mi)) return false;

                int w = winRect.Right - winRect.Left;
                int h = winRect.Bottom - winRect.Top;
                int mw = mi.rcMonitor.Right - mi.rcMonitor.Left;
                int mh = mi.rcMonitor.Bottom - mi.rcMonitor.Top;

                return winRect.Left <= mi.rcMonitor.Left &&
                       winRect.Top <= mi.rcMonitor.Top &&
                       w >= mw && h >= mh;
            }
            catch
            {
                return false;
            }
        }
    }
    #endregion

    internal class Program
    {
        private static readonly object ConsoleLock = new();
        private static GlobalSystemMediaTransportControlsSessionManager? _smtcManager;
        private static string _lastTrackSignature = "";
        private static string? _cachedAlbumArt = null;
        private static string _lastMediaJson = "";

        private static int _lastVolume = -1;
        private static bool _lastMuted = false;
        private static bool _lastMicMuted = false;
        private static int _lastMicVolume = 100;
        private static bool _lastFullscreen = false;
        private static bool _lastMaximized = false;

        private static readonly HashSet<uint> SeenNotificationIds = new();
        private static bool _notificationsInitialized = false;

        private static void EmitJson(object payload)
        {
            string line = JsonSerializer.Serialize(payload);
            lock (ConsoleLock)
            {
                Console.Out.WriteLine(line);
                Console.Out.Flush();
            }
        }

        private static IAudioEndpointVolume? GetEndpointVolume(EDataFlow flow)
        {
            try
            {
                var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
                int hr = enumerator.GetDefaultAudioEndpoint(flow, ERole.eMultimedia, out IMMDevice device);
                if (hr != 0 || device == null)
                {
                    hr = enumerator.GetDefaultAudioEndpoint(flow, ERole.eConsole, out device!);
                    if (hr != 0 || device == null) return null;
                }
                Guid iid = typeof(IAudioEndpointVolume).GUID;
                hr = device.Activate(ref iid, 23 /* CLSCTX_ALL */, IntPtr.Zero, out object obj);
                if (hr != 0 || obj == null) return null;
                return (IAudioEndpointVolume)obj;
            }
            catch
            {
                return null;
            }
        }

        private static void PollAudio(bool forceEmit = false)
        {
            int vol = _lastVolume < 0 ? 50 : _lastVolume;
            bool muted = _lastMuted;
            bool micMuted = _lastMicMuted;
            int micVol = _lastMicVolume;

            var renderEndpoint = GetEndpointVolume(EDataFlow.eRender);
            if (renderEndpoint != null)
            {
                try
                {
                    renderEndpoint.GetMasterVolumeLevelScalar(out float level);
                    renderEndpoint.GetMute(out bool isMuted);
                    vol = (int)Math.Round(level * 100f);
                    muted = isMuted;
                }
                catch { }
            }

            var captureEndpoint = GetEndpointVolume(EDataFlow.eCapture);
            if (captureEndpoint != null)
            {
                try
                {
                    captureEndpoint.GetMasterVolumeLevelScalar(out float micLevel);
                    captureEndpoint.GetMute(out bool isMicMuted);
                    micVol = (int)Math.Round(micLevel * 100f);
                    micMuted = isMicMuted;
                }
                catch { }
            }

            if (forceEmit || vol != _lastVolume || muted != _lastMuted || micMuted != _lastMicMuted || micVol != _lastMicVolume)
            {
                bool systemVolumeChanged = !forceEmit && _lastVolume >= 0 && (vol != _lastVolume || muted != _lastMuted);
                bool systemMicChanged = !forceEmit && (micMuted != _lastMicMuted);

                _lastVolume = vol;
                _lastMuted = muted;
                _lastMicMuted = micMuted;
                _lastMicVolume = micVol;

                EmitJson(new
                {
                    type = "audio",
                    volume = vol,
                    muted = muted,
                    micMuted = micMuted,
                    micVolume = micVol,
                    systemVolumeChanged = systemVolumeChanged,
                    systemMicChanged = systemMicChanged
                });
            }
        }

        private static void SetSpeakerVolume(int targetPercent)
        {
            var ep = GetEndpointVolume(EDataFlow.eRender);
            if (ep == null) return;
            try
            {
                float scalar = Math.Clamp(targetPercent / 100f, 0f, 1f);
                Guid ctx = Guid.Empty;
                ep.SetMasterVolumeLevelScalar(scalar, ref ctx);
                if (targetPercent > 0)
                {
                    ep.SetMute(false, ref ctx);
                }
                PollAudio(true);
            }
            catch { }
        }

        private static void SetSpeakerMute(bool mute)
        {
            var ep = GetEndpointVolume(EDataFlow.eRender);
            if (ep == null) return;
            try
            {
                Guid ctx = Guid.Empty;
                ep.SetMute(mute, ref ctx);
                PollAudio(true);
            }
            catch { }
        }

        private static void SetMicMute(bool mute)
        {
            var ep = GetEndpointVolume(EDataFlow.eCapture);
            if (ep != null)
            {
                try
                {
                    Guid ctx = Guid.Empty;
                    ep.SetMute(mute, ref ctx);
                }
                catch { }
            }
            _lastMicMuted = mute;
            PollAudio(true);
        }

        private static async Task<string?> ReadThumbnailBase64Async(IRandomAccessStreamReference? thumbRef)
        {
            if (thumbRef == null) return null;
            try
            {
                using IRandomAccessStreamWithContentType stream = await thumbRef.OpenReadAsync();
                using var mem = new MemoryStream();
                await stream.AsStreamForRead().CopyToAsync(mem);
                byte[] bytes = mem.ToArray();
                if (bytes.Length == 0) return null;
                return "data:image/png;base64," + Convert.ToBase64String(bytes);
            }
            catch
            {
                return null;
            }
        }

        private static async Task PollMediaAsync(bool forceEmit = false)
        {
            try
            {
                if (_smtcManager == null)
                {
                    _smtcManager = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
                }

                var session = _smtcManager?.GetCurrentSession();
                if (session == null)
                {
                    if (forceEmit || _lastMediaJson != "null")
                    {
                        _lastMediaJson = "null";
                        EmitJson(new { type = "media", media = (object?)null });
                    }
                    return;
                }

                var props = await session.TryGetMediaPropertiesAsync();
                var playback = session.GetPlaybackInfo();
                var timeline = session.GetTimelineProperties();

                string title = props?.Title ?? "";
                string artist = props?.Artist ?? "";
                string album = props?.AlbumTitle ?? "";
                string appId = session.SourceAppUserModelId ?? "Sistema";

                if (string.IsNullOrWhiteSpace(title))
                {
                    if (forceEmit || _lastMediaJson != "null")
                    {
                        _lastMediaJson = "null";
                        EmitJson(new { type = "media", media = (object?)null });
                    }
                    return;
                }

                string sig = $"{title}|{artist}|{album}";
                if (sig != _lastTrackSignature)
                {
                    _lastTrackSignature = sig;
                    _cachedAlbumArt = await ReadThumbnailBase64Async(props?.Thumbnail);
                }

                bool isPlaying = playback?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
                double posSec = Math.Max(0, timeline?.Position.TotalSeconds ?? 0);
                double durSec = Math.Max(0, timeline?.EndTime.TotalSeconds ?? 0);

                var mediaObj = new
                {
                    title,
                    artist,
                    album,
                    appName = appId,
                    isPlaying,
                    albumArt = _cachedAlbumArt,
                    positionSec = Math.Round(posSec, 1),
                    durationSec = Math.Round(durSec, 1)
                };

                string serialized = JsonSerializer.Serialize(mediaObj);
                if (forceEmit || serialized != _lastMediaJson)
                {
                    _lastMediaJson = serialized;
                    EmitJson(new { type = "media", media = mediaObj });
                }
            }
            catch
            {
                // Ignore transient WinRT media errors
            }
        }

        private static async Task PollNotificationsAsync()
        {
            try
            {
                var listener = UserNotificationListener.Current;
                var access = listener.GetAccessStatus();
                if (access == UserNotificationListenerAccessStatus.Unspecified)
                {
                    access = await listener.RequestAccessAsync();
                }
                if (access != UserNotificationListenerAccessStatus.Allowed)
                {
                    return;
                }

                var notifs = await listener.GetNotificationsAsync(NotificationKinds.Toast);
                if (!_notificationsInitialized)
                {
                    foreach (var n in notifs)
                    {
                        SeenNotificationIds.Add(n.Id);
                    }
                    _notificationsInitialized = true;
                    return;
                }

                foreach (var n in notifs)
                {
                    if (SeenNotificationIds.Contains(n.Id)) continue;
                    SeenNotificationIds.Add(n.Id);

                    string appName = "Aplicativo";
                    string appId = "win.app";
                    try
                    {
                        appName = n.AppInfo?.DisplayInfo?.DisplayName ?? "Aplicativo";
                        appId = n.AppInfo?.AppUserModelId ?? appName;
                    }
                    catch { }

                    var binding = n.Notification?.Visual?.GetBinding(KnownNotificationBindings.ToastGeneric);
                    if (binding == null) continue;

                    var texts = binding.GetTextElements().Select(t => t.Text).Where(t => !string.IsNullOrWhiteSpace(t)).ToList();
                    if (texts.Count == 0) continue;

                    string sender = texts[0];
                    string message = texts.Count > 1 ? string.Join(" — ", texts.Skip(1)) : texts[0];

                    EmitJson(new
                    {
                        type = "notification",
                        id = $"win-{n.Id}-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
                        appName,
                        appId,
                        sender,
                        message,
                        timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                    });
                }
            }
            catch
            {
                // Notification listener may not be supported in unpackaged contexts on older builds
            }
        }

        private static async Task HandleCommandAsync(string line)
        {
            try
            {
                using var doc = JsonDocument.Parse(line);
                var root = doc.RootElement;
                if (!root.TryGetProperty("cmd", out var cmdProp)) return;
                string cmd = cmdProp.GetString() ?? "";

                switch (cmd)
                {
                    case "audio:set-volume":
                        if (root.TryGetProperty("value", out var vProp))
                            SetSpeakerVolume(vProp.GetInt32());
                        break;

                    case "audio:set-mute":
                        if (root.TryGetProperty("value", out var mProp))
                            SetSpeakerMute(mProp.GetBoolean());
                        break;

                    case "audio:set-mic-mute":
                        if (root.TryGetProperty("value", out var mmProp))
                            SetMicMute(mmProp.GetBoolean());
                        break;

                    case "audio:toggle-mic-mute":
                        SetMicMute(!_lastMicMuted);
                        break;

                    case "media:play-pause":
                        {
                            var session = _smtcManager?.GetCurrentSession();
                            if (session != null) await session.TryTogglePlayPauseAsync();
                            await PollMediaAsync(true);
                        }
                        break;

                    case "media:next":
                        {
                            var session = _smtcManager?.GetCurrentSession();
                            if (session != null) await session.TrySkipNextAsync();
                            await Task.Delay(180);
                            await PollMediaAsync(true);
                        }
                        break;

                    case "media:prev":
                        {
                            var session = _smtcManager?.GetCurrentSession();
                            if (session != null) await session.TrySkipPreviousAsync();
                            await Task.Delay(180);
                            await PollMediaAsync(true);
                        }
                        break;

                    case "media:seek":
                        if (root.TryGetProperty("value", out var sProp))
                        {
                            var session = _smtcManager?.GetCurrentSession();
                            if (session != null)
                            {
                                double sec = sProp.GetDouble();
                                await session.TryChangePlaybackPositionAsync(TimeSpan.FromSeconds(sec).Ticks);
                                await PollMediaAsync(true);
                            }
                        }
                        break;

                    case "refresh":
                        PollAudio(true);
                        await PollMediaAsync(true);
                        break;
                }
            }
            catch { }
        }

        public static async Task Main(string[] args)
        {
            Console.InputEncoding = Encoding.UTF8;
            Console.OutputEncoding = Encoding.UTF8;

            if (args.Contains("--self-test"))
            {
                PollAudio(true);
                await PollMediaAsync(true);
                return;
            }

            // Start stdin command reader task
            _ = Task.Run(async () =>
            {
                while (true)
                {
                    string? line = await Console.In.ReadLineAsync();
                    if (line == null) Environment.Exit(0);
                    if (!string.IsNullOrWhiteSpace(line))
                    {
                        await HandleCommandAsync(line);
                    }
                }
            });

            // Initial snapshot
            PollAudio(true);
            await PollMediaAsync(true);

            int tick = 0;
            while (true)
            {
                PollAudio(false);

                if (tick % 3 == 0) // Every ~600ms
                {
                    await PollMediaAsync(false);
                    await PollNotificationsAsync();

                    bool fs = Win32.IsForegroundFullscreen();
                    bool max = Win32.IsForegroundMaximized();
                    if (fs != _lastFullscreen || max != _lastMaximized)
                    {
                        _lastFullscreen = fs;
                        _lastMaximized = max;
                        EmitJson(new { type = "fullscreen", isFullscreen = fs, isMaximized = max });
                    }
                }

                tick++;
                await Task.Delay(200);
            }
        }
    }
}
