using System.Runtime.InteropServices;

namespace TeaVinylFields;

public sealed class AudioMeterService : IDisposable
{
    private enum EDataFlow { eRender = 0, eCapture = 1, eAll = 2 }
    private enum ERole { eConsole = 0, eMultimedia = 1, eCommunications = 2 }

    [ComImport]
    [Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
    private class MMDeviceEnumeratorComObject { }

    [ComImport]
    [Guid("A95664D2-9614-4F35-A746-DE8DB63617E6")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDeviceEnumerator
    {
        int NotImpl1();
        [PreserveSig]
        int GetDefaultAudioEndpoint(EDataFlow dataFlow, ERole role, out IMMDevice ppDevice);
    }

    [ComImport]
    [Guid("D666063F-1587-4E43-81F1-B948E807363F")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IMMDevice
    {
        [PreserveSig]
        int Activate(ref Guid iid, uint dwClsCtx, IntPtr pActivationParams,
            [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
    }

    [ComImport]
    [Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface IAudioMeterInformation
    {
        [PreserveSig]
        int GetPeakValue(out float pfPeak);
    }

    private IAudioMeterInformation? _meter;
    private float _energy;
    private float _rollingAvg;
    private float _beat;
    private long _lastReinitMs;

    public float CurrentPeak { get; private set; }
    public float CurrentEnergy => _energy;
    public float CurrentBeat => _beat;
    public bool IsAvailable => _meter != null;

    public AudioMeterService()
    {
        TryInitMeter();
    }

    private void TryInitMeter()
    {
        try
        {
            var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorComObject();
            int hr = enumerator.GetDefaultAudioEndpoint(EDataFlow.eRender, ERole.eMultimedia, out var device);
            if (hr != 0 || device == null)
            {
                _meter = null;
                return;
            }

            var iid = typeof(IAudioMeterInformation).GUID;
            hr = device.Activate(ref iid, 0x17 /* CLSCTX_ALL */, IntPtr.Zero, out var iface);
            _meter = hr == 0 ? iface as IAudioMeterInformation : null;
        }
        catch
        {
            _meter = null;
        }
    }

    public (float peak, float energy, float beat) Sample()
    {
        if (_meter == null)
        {
            long now = Environment.TickCount64;
            if (now - _lastReinitMs > 5000)
            {
                _lastReinitMs = now;
                TryInitMeter();
            }
            if (_meter == null)
            {
                _energy *= 0.85f;
                _beat *= 0.8f;
                return (0f, _energy, _beat);
            }
        }

        try
        {
            int hr = _meter.GetPeakValue(out float peak);
            if (hr != 0)
            {
                _meter = null;
                return (0f, _energy * 0.9f, _beat * 0.8f);
            }

            peak = Math.Clamp(peak, 0f, 1f);
            CurrentPeak = peak;
            _energy = _energy * 0.72f + peak * 0.28f;
            _rollingAvg = _rollingAvg * 0.90f + peak * 0.10f;
            float instantBeat = Math.Clamp((peak - _rollingAvg) * 3.4f, 0f, 1f);
            _beat = Math.Max(instantBeat, _beat * 0.76f);
            return (peak, _energy, _beat);
        }
        catch
        {
            _meter = null;
            return (0f, 0f, 0f);
        }
    }

    public void Dispose()
    {
        if (_meter != null && Marshal.IsComObject(_meter))
        {
            Marshal.ReleaseComObject(_meter);
        }
        _meter = null;
    }
}
