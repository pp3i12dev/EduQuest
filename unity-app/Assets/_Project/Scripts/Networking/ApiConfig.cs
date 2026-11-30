public static class ApiConfig
{
    public const string ProductionOrigin = "https://eduquesti12.vercel.app";
#if UNITY_EDITOR
    public const string BaseUrl = "http://localhost:3000/api";
    public const string WebAdminUrl = "http://localhost:5173/login";
#else
    public const string BaseUrl = ProductionOrigin + "/api";
    public const string WebAdminUrl = ProductionOrigin + "/login";
#endif
}
