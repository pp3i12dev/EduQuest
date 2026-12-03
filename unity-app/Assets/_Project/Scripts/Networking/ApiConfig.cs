using System;
using System.Threading.Tasks;
using UnityEngine;
#if UNITY_EDITOR
using UnityEngine.Networking;
using Newtonsoft.Json.Linq;
#endif

public static class ApiConfig
{
    public const string ProductionOrigin = "https://eduquesti12.vercel.app";
    public const string BaseUrl = ProductionOrigin + "/api";
#if UNITY_EDITOR
    private const string LocalBaseUrl = "http://localhost:3000/api";
    private const string LocalWebAdminUrl = "http://localhost:5173/login";
    private static Task<string> resolution;

    // Una sola detección por ejecución del editor, también sin Domain Reload.
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetResolution() => resolution = null;

    public static string WebAdminUrl =>
        resolution != null && resolution.Status == TaskStatus.RanToCompletion &&
        resolution.Result == LocalBaseUrl ? LocalWebAdminUrl : ProductionOrigin + "/login";

    public static Task<string> ResolveBaseUrlAsync()
    {
        // Si ambos servidores fallaron, permitir reintentar en la próxima petición.
        // Compartir la tarea evita detecciones simultáneas y cambios de servidor.
        if (resolution == null || resolution.IsFaulted || resolution.IsCanceled)
            resolution = DetectServerAsync();
        return resolution;
    }

    private static async Task<string> DetectServerAsync()
    {
        if (await IsHealthyAsync(BaseUrl, 10))
        {
            Debug.Log("EduQuest: API de Vercel seleccionada: " + BaseUrl);
            return BaseUrl;
        }
        if (await IsHealthyAsync(LocalBaseUrl, 3))
        {
            Debug.Log("EduQuest: Vercel no disponible; API local seleccionada: " + LocalBaseUrl);
            return LocalBaseUrl;
        }
        throw new ApiException("No se pudo conectar con Vercel ni con localhost:3000. Verificá la conexión y el servidor Express.");
    }

    private static async Task<bool> IsHealthyAsync(string apiUrl, int timeoutSeconds)
    {
        using (var request = UnityWebRequest.Get(apiUrl + "/health"))
        {
            request.timeout = timeoutSeconds;
            request.redirectLimit = 0;
            try
            {
                var operation = request.SendWebRequest();
                while (!operation.isDone) await Task.Yield();
                if (request.result != UnityWebRequest.Result.Success || request.responseCode != 200)
                    return false;
                var ok = JObject.Parse(request.downloadHandler.text)["ok"];
                return ok != null && ok.Type == JTokenType.Boolean && ok.Value<bool>();
            }
            catch (Newtonsoft.Json.JsonException)
            {
                return false;
            }
            catch (InvalidOperationException ex)
            {
                // Unity puede bloquear HTTP local según los Player Settings.
                Debug.LogWarning("EduQuest: no se pudo comprobar " + apiUrl + ": " + ex.Message);
                return false;
            }
        }
    }
#else
    // En un APK, localhost sería el propio teléfono, no la PC de desarrollo.
    public const string WebAdminUrl = ProductionOrigin + "/login";
    public static Task<string> ResolveBaseUrlAsync() => Task.FromResult(BaseUrl);
#endif

    public static string ForumAccessUrl => WebAdminUrl.Substring(0, WebAdminUrl.LastIndexOf('/')) + "/acceso-desde-app";

    public static async void OpenEmailVerification()
    {
        try
        {
            await ResolveBaseUrlAsync();
            Application.OpenURL(WebAdminUrl.Substring(0, WebAdminUrl.LastIndexOf('/')) + "/verificar-correo");
        }
        catch (ApiException ex) { Debug.LogWarning("EduQuest: " + ex.Message); }
    }

    // Los botones existentes usan el mismo entorno que la API, sin añadir UI.
    public static async void OpenWebAdmin()
    {
        try
        {
            await ResolveBaseUrlAsync();
            Application.OpenURL(WebAdminUrl);
        }
        catch (ApiException ex)
        {
            Debug.LogWarning("EduQuest: " + ex.Message);
        }
    }
}
