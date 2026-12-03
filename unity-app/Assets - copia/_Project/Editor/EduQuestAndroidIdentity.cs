#if UNITY_EDITOR
using System;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.Android;
using UnityEngine;

// El nombre y los iconos se guardan en los ajustes reales del proyecto antes de compilar.
public sealed class EduQuestAndroidIdentity : IPreprocessBuildWithReport
{
    private const string IconPath = "Assets/_Project/Editor/EduQuestAppIcon.png";
    public int callbackOrder => -1000;

    [MenuItem("EduQuest/Android/Aplicar nombre e icono EduQuest")]
    public static void Apply()
    {
        var icon = AssetDatabase.LoadAssetAtPath<Texture2D>(IconPath);
        if (icon == null) throw new BuildFailedException("No se encontró el icono EduQuest: " + IconPath);
        var adaptive = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Editor/EduQuestAdaptiveIcon.png");
        var background = AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/_Project/Editor/EduQuestIconBackground.png");
        if (adaptive == null || background == null) throw new BuildFailedException("Faltan las capas del icono adaptable de EduQuest.");
        PlayerSettings.productName = "EduQuest";
        var target = NamedBuildTarget.Android;
        foreach (var kind in new[] { AndroidPlatformIconKind.Legacy, AndroidPlatformIconKind.Round, AndroidPlatformIconKind.Adaptive })
        {
            var icons = PlayerSettings.GetPlatformIcons(target, kind);
            foreach (var item in icons)
            {
                if (kind == AndroidPlatformIconKind.Adaptive && item.maxLayerCount > 1)
                {
                    var layers = Enumerable.Repeat<Texture2D>(null, item.maxLayerCount).ToArray();
                    layers[0] = background; layers[1] = adaptive;
                    item.SetTextures(layers);
                }
                else item.SetTexture(icon, 0);
            }
            PlayerSettings.SetPlatformIcons(target, kind, icons);
        }
        AssetDatabase.SaveAssets();
    }

    public void OnPreprocessBuild(BuildReport report)
    {
        if (report.summary.platform != BuildTarget.Android) return;
        Apply();
        // La configuración también funciona como ventana superpuesta, aunque falte EQ_Settings.
        // El resto de las escenas se debe verificar en el perfil Android activo.
        var required = new[]{ "Welcome", "Login", "ForgotPassword", "Register", "Home", "Subjects", "Activities", "Profile", "Settings", "History", "Practice", "Game", "Result" };
        var shared = EditorBuildSettings.scenes.Where(scene => scene.enabled).Select(scene => scene.path).ToArray();
        var missing = required.Where(name => !shared.Any(path => path.EndsWith("/EQ_" + name + ".unity"))).ToArray();
        if (missing.Length > 0) Debug.LogWarning("EduQuest: faltan escenas en la lista compartida: " + string.Join(", ", missing) + ". Revisá también la lista propia del perfil Android.");
        Debug.Log("EduQuest: identidad Android aplicada. Verificá la lista de escenas del perfil activo.");
    }
}
#endif
