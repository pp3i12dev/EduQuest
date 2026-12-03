using UnityEngine;
using UnityEngine.UIElements;

namespace EduQuest.Student
{
    public partial class EduQuestScreen
    {
        // Escucha los botones de la escena, incluidos los creados en tiempo de ejecución
        // (respuestas, avatares, resultados e historial). Evita tocar cada botón a mano.
        private void SetupGlobalAudio()
        {
            EduQuestSound.Prepare();
            root.RegisterCallback<ClickEvent>(OnUiClick, TrickleDown.TrickleDown);
        }

        private void OnUiClick(ClickEvent evt)
        {
            var element = evt.target as VisualElement;
            while (element != null && element != root)
            {
                if (element is Button button)
                {
                    if (button.enabledInHierarchy && !button.ClassListContains("eq-review-audio"))
                    {
                        string id = button.name ?? "";
                        bool navigation = id == "back" || id == "close-menu" ||
                            id == "home" || id == "history" || id == "practice" ||
                            id == "nav-logout" || id.StartsWith("nav-") || id.StartsWith("go-");
                        if (navigation) EduQuestSound.Back();
                        else EduQuestSound.Tap();
                    }
                    break;
                }
                element = element.parent;
            }
        }

        private VisualElement settingsOverlay;
        private void OpenSettings()
        {
            if (settingsOverlay != null) return;
            var tree = Resources.Load<VisualTreeAsset>("EduQuest/Views/Settings");
            if (tree == null) { Status("No se encontró la configuración."); return; }
            root.Q<VisualElement>(className: "screen")?.RemoveFromClassList("menu-open");
            settingsOverlay = new VisualElement { name = "settings-overlay" };
            settingsOverlay.style.position = Position.Absolute;
            settingsOverlay.style.left = 0; settingsOverlay.style.right = 0;
            settingsOverlay.style.top = 0; settingsOverlay.style.bottom = 0;
            settingsOverlay.style.backgroundColor = new Color(0.16f, 0.09f, 0.36f);
            var view = tree.Instantiate();
            view.style.flexGrow = 1;
            settingsOverlay.Add(view);
            var original = root.Q<VisualElement>(className: "screen");
            var inner = view.Q<VisualElement>(className: "screen");
            if (inner != null && original != null)
            {
                foreach (var cls in new[]{ "mobile-portrait", "eq-compact", "eq-very-short" })
                    inner.EnableInClassList(cls, original.ClassListContains(cls));
                inner.style.paddingTop = original.style.paddingTop;
                inner.style.paddingBottom = original.style.paddingBottom;
                inner.style.paddingLeft = original.style.paddingLeft;
                inner.style.paddingRight = original.style.paddingRight;
            }
            root.Add(settingsOverlay);
            settingsOverlay.BringToFront();
            // El contenido anterior no puede recibir pulsaciones detrás de la configuración.
            if (original != null) original.SetEnabled(false);
            void Close()
            {
                settingsOverlay?.RemoveFromHierarchy(); settingsOverlay = null;
                if (original != null) original.SetEnabled(true);
            }
            view.Q<Button>("settings-back")?.RegisterCallback<ClickEvent>(_ => Close());
            view.Q<Button>("settings-back-top")?.RegisterCallback<ClickEvent>(_ => Close());
            SetupAudioPreferences(view);
            ApplyThemeArt();
        }

        private void SetupSettings()
        {
            SetupAudioPreferences();
            Click("settings-back", () => StudentNavigation.Go("Home"));
            Click("settings-back-top", () => StudentNavigation.Go("Home"));
        }

        private void SetupAudioPreferences(VisualElement scope = null)
        {
            var container = (scope ?? root).Q<VisualElement>("audio-settings");
            var toggle = (scope ?? root).Q<Button>("audio-toggle");
            if (container == null || toggle == null) return;

            void RefreshLabel()
            {
                toggle.text = EduQuestSound.Enabled ? "Sonidos: ACTIVADOS" : "Sonidos: DESACTIVADOS";
            }
            RefreshLabel();
            toggle.clicked += () =>
            {
                bool enable = !EduQuestSound.Enabled;
                EduQuestSound.SetEnabled(enable);
                RefreshLabel();
                if (enable) EduQuestSound.Tap();
            };

            var slider = new Slider("Volumen", 0f, 1f) { value = EduQuestSound.Volume };
            slider.AddToClassList("eq-audio-volume");
            slider.RegisterValueChangedCallback(e => EduQuestSound.SetVolume(e.newValue));
            container.Add(slider);

            var musicTitle = new Label("Música de fondo");
            musicTitle.AddToClassList("eq-audio-music-title");
            container.Add(musicTitle);
            var musicToggle = new Button();
            musicToggle.AddToClassList("secondary");
            void RefreshMusic() { musicToggle.text = EduQuestSound.MusicEnabled ? "Música: ACTIVADA" : "Música: DESACTIVADA"; }
            RefreshMusic();
            musicToggle.clicked += () =>
            {
                EduQuestSound.SetMusicEnabled(!EduQuestSound.MusicEnabled);
                RefreshMusic();
            };
            container.Add(musicToggle);
            var musicVolume = new Slider("Volumen de música", 0f, 1f) { value = EduQuestSound.MusicVolume };
            musicVolume.AddToClassList("eq-audio-volume");
            musicVolume.RegisterValueChangedCallback(e => EduQuestSound.SetMusicVolume(e.newValue));
            container.Add(musicVolume);
        }
    }
}
