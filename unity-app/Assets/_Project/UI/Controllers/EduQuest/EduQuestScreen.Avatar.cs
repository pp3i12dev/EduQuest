using System;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.UIElements;

namespace EduQuest.Student
{
    // Selector de avatares: se consulta/guarda en PostgreSQL a través del backend.
    // No se utiliza PlayerPrefs ni se modifica ninguna escena ni la lógica de juegos.
    public partial class EduQuestScreen
    {
        private static readonly string[] BoyAvatars =
            { "boy_01", "boy_02", "boy_03", "boy_04", "boy_05", "boy_06", "boy_07", "boy_08", "boy_09", "boy_10" };
        private static readonly string[] GirlAvatars =
            { "girl_01", "girl_02", "girl_03", "girl_04", "girl_05", "girl_06", "girl_07", "girl_08", "girl_09", "girl_10" };

        private static string savedAvatarId;
        private static int savedAvatarUserId = -1;
        private static int savedAvatarSessionRevision = -1;
        private string pendingAvatarId;
        private bool avatarSelectionChanged, avatarSaving;
        private bool girlsVisible;
        private static int avatarRequestEpoch;
        private static Task<AvatarDTO> pendingAvatarSave;
        private static int pendingAvatarSaveRevision = -1;

        private static string SafeAvatarId(string value)
        {
            foreach (var id in BoyAvatars) if (id == value) return id;
            foreach (var id in GirlAvatars) if (id == value) return id;
            return null;
        }

        private static void SetCachedAvatar(int userId, int revision, string avatarId)
        {
            savedAvatarUserId = userId;
            savedAvatarSessionRevision = revision;
            savedAvatarId = SafeAvatarId(avatarId);
        }

        private static string CurrentCachedAvatar()
        {
            var session = EduQuestRuntime.Session;
            return session.IsStudent() && session.CurrentUser?.id == savedAvatarUserId &&
                session.Revision == savedAvatarSessionRevision ? savedAvatarId : null;
        }

        private static bool AvatarSessionMatches(int userId, int revision)
        {
            var session = EduQuestRuntime.Session;
            return session.IsStudent() && session.Revision == revision && session.CurrentUser?.id == userId;
        }

        private void ShowSavedAvatar()
        {
            if (root == null) return;
            var user = EduQuestRuntime.Session.CurrentUser;
            if (user == null) return;
            string confirmed = CurrentCachedAvatar();
            PaintAvatar(Q<VisualElement>("avatar"), confirmed);
            PaintAvatar(Q<VisualElement>("drawer-avatar"), confirmed);
            // En Perfil no debe conservarse el avatar fijo predefinido.
            if (currentScene == "Profile")
                PaintAvatar(Q<VisualElement>("profile-avatar-preview"), pendingAvatarId);
        }

        private static void PaintAvatar(VisualElement element, string avatarId)
        {
            if (element == null) return;
            // Los PNG de Unity pueden importarse como Texture2D o como Sprite.
            // No depender de que el importador permita leer la textura directamente.
            element.style.backgroundImage = new StyleBackground(StyleKeyword.None);
            string validId = SafeAvatarId(avatarId);
            if (validId == null) return; // círculo neutro hasta recibir el avatar confirmado
            var key = "EduQuest/Avatars/" + validId;
            var sprite = Resources.Load<Sprite>(key);
            var tex = Resources.Load<Texture2D>(key);
            if (sprite != null) element.style.backgroundImage = new StyleBackground(sprite);
            else if (tex != null) element.style.backgroundImage = new StyleBackground(tex);
            else { Debug.LogWarning("EduQuest: avatar no importado en Resources: " + key); return; }

            element.style.backgroundRepeat = new BackgroundRepeat(Repeat.NoRepeat, Repeat.NoRepeat);
            element.style.backgroundPositionX = new BackgroundPosition(BackgroundPositionKeyword.Center);
            element.style.backgroundPositionY = new BackgroundPosition(BackgroundPositionKeyword.Center);

            bool compactSelector = element.ClassListContains("eq-avatar-item") || element.name == "profile-avatar-preview";
            element.style.backgroundSize = new BackgroundSize(compactSelector ? BackgroundSizeType.Contain : BackgroundSizeType.Cover);
        }

        // Se invoca al abrir cada pantalla autenticada. En el Home el resultado
        // también actualiza el avatar del menú lateral.
        private async void RefreshSavedAvatar()
        {
            var session = EduQuestRuntime.Session;
            if (!session.IsStudent()) return;
            int revision = session.Revision;
            int userId = session.CurrentUser.id;
            int epoch = ++avatarRequestEpoch;
            try
            {
                // Si se navega durante un guardado, esperar su confirmación antes de consultar.
                var saving = pendingAvatarSaveRevision == revision ? pendingAvatarSave : null;
                if (saving != null)
                {
                    try { await saving; } catch (Exception) { /* consultar el valor real igualmente */ }
                    if (this == null || !AvatarSessionMatches(userId, revision) || epoch != avatarRequestEpoch) return;
                }
                var response = await EduQuestRuntime.Student.Avatar();
                if (this == null || !AvatarSessionMatches(userId, revision) || epoch != avatarRequestEpoch) return;
                string confirmed = SafeAvatarId(response?.avatarId);
                if (confirmed == null) throw new Exception("El servidor no devolvió un avatar válido.");
                SetCachedAvatar(userId, revision, confirmed);
                if (currentScene == "Profile" && !avatarSelectionChanged && !avatarSaving)
                {
                    pendingAvatarId = confirmed;
                    girlsVisible = confirmed.StartsWith("girl_", StringComparison.Ordinal);
                    RenderAvatarOptions();
                }
                ShowSavedAvatar();
            }
            catch (Exception ex)
            {
                if (this == null || !AvatarSessionMatches(userId, revision) || epoch != avatarRequestEpoch) return;
                Debug.LogWarning("EduQuest: no se pudo cargar el avatar: " + ex.Message);
                // No usar la imagen antigua ni seleccionar boy_01 ficticiamente.
                // Se conserva sólo una elección previamente confirmada en esta sesión.
                if (currentScene == "Profile" && CurrentCachedAvatar() == null && !avatarSelectionChanged)
                    Status("No se pudo cargar tu avatar. Podés seleccionar uno o volver a abrir Perfil.");
            }
        }

        private void SetupAvatarPicker()
        {
            pendingAvatarId = CurrentCachedAvatar();
            girlsVisible = pendingAvatarId != null && pendingAvatarId.StartsWith("girl_", StringComparison.Ordinal);
            Click("avatar-boys", () => { girlsVisible = false; RenderAvatarOptions(); });
            Click("avatar-girls", () => { girlsVisible = true; RenderAvatarOptions(); });
            Click("save-avatar", SaveAvatar);
            RenderAvatarOptions();
        }

        private async void SaveAvatar()
        {
            string chosen = SafeAvatarId(pendingAvatarId);
            var session = EduQuestRuntime.Session;
            if (avatarSaving || chosen == null || !session.IsStudent()) return;
            int revision = session.Revision;
            int userId = session.CurrentUser.id;
            if (pendingAvatarSaveRevision == revision && pendingAvatarSave != null && !pendingAvatarSave.IsCompleted)
            {
                Status("Hay un avatar guardándose. Volvé a intentar en unos instantes.");
                return;
            }
            avatarSaving = true;
            avatarRequestEpoch++; // invalida GET anteriores al guardado
            RenderAvatarOptions();
            Status("Guardando avatar...");
            Task<AvatarDTO> saving = null;
            try
            {
                saving = EduQuestRuntime.Student.UpdateAvatar(chosen);
                pendingAvatarSave = saving;
                pendingAvatarSaveRevision = revision;
                var response = await saving;
                if (!AvatarSessionMatches(userId, revision)) return;
                string confirmed = SafeAvatarId(response?.avatarId);
                if (confirmed == null) throw new Exception("El servidor no confirmó el avatar.");
                SetCachedAvatar(userId, revision, confirmed);
                if (this == null) return;
                pendingAvatarId = confirmed;
                avatarSelectionChanged = false;
                girlsVisible = confirmed.StartsWith("girl_", StringComparison.Ordinal);
                ShowSavedAvatar();
                Status("¡Avatar guardado! Lo vas a ver también en Inicio.", true);
            }
            catch (Exception ex)
            {
                if (this != null && AvatarSessionMatches(userId, revision)) Status(ex.Message);
            }
            finally
            {
                if (ReferenceEquals(pendingAvatarSave, saving))
                {
                    pendingAvatarSave = null;
                    pendingAvatarSaveRevision = -1;
                }
                avatarSaving = false;
                if (this != null && AvatarSessionMatches(userId, revision)) RenderAvatarOptions();
            }
        }

        private void RenderAvatarOptions()
        {
            if (root == null) return;
            var grid = Q<VisualElement>("avatar-grid");
            if (grid == null) return;
            grid.Clear();
            foreach (var id in girlsVisible ? GirlAvatars : BoyAvatars)
            {
                string chosenId = id;
                var item = new Button(() =>
                {
                    if (avatarSaving) return;
                    avatarSelectionChanged = true;
                    pendingAvatarId = chosenId;
                    RenderAvatarOptions();
                });
                item.AddToClassList("eq-avatar-item");
                if (pendingAvatarId == chosenId) item.AddToClassList("eq-avatar-selected");
                item.tooltip = (girlsVisible ? "Avatar de niña " : "Avatar de niño ") + chosenId.Substring(chosenId.Length - 2);
                item.SetEnabled(!avatarSaving);
                item.text = "";
                PaintAvatar(item, chosenId);
                grid.Add(item);
            }
            var boys = Q<Button>("avatar-boys");
            var girls = Q<Button>("avatar-girls");
            boys?.EnableInClassList("eq-avatar-tab-active", !girlsVisible);
            girls?.EnableInClassList("eq-avatar-tab-active", girlsVisible);
            PaintAvatar(Q<VisualElement>("profile-avatar-preview"), pendingAvatarId);
            Q<Button>("save-avatar")?.SetEnabled(!avatarSaving && SafeAvatarId(pendingAvatarId) != null);
        }
    }
}
