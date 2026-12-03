using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using UnityEngine;
using UnityEngine.UIElements;

namespace EduQuest.Student
{
    public partial class EduQuestScreen
    {
        private List<InstitutionDTO> institutions = new List<InstitutionDTO>();
        private List<CareerDTO> careers = new List<CareerDTO>();
        private List<CourseDTO> courses = new List<CourseDTO>();
        private int selectedInstitution, selectedCareer, selectedCourse;
        private bool registrationBusy, registrationUnavailable;
        private string lastRegistrationEmail;

        private static string CourseShiftLabel(string shift)
        {
            switch (shift)
            {
                case "MANANA": return "mañana";
                case "TARDE": return "tarde";
                case "NOCHE": return "noche";
                default: return "por definir";
            }
        }


        private void SetupWelcome()
        {
            Click("login", () => StudentNavigation.Go("Login"));
            Click("register", () => StudentNavigation.Go("Register"));
            Click("web-admin", ApiConfig.OpenWebAdmin);
        }
        private void SetupLogin()
        {
            Password("password");
            // El icono de ojo era un VisualElement inerte. Ahora es un Button
            // táctil que cambia realmente TextField.isPasswordField.
            var passwordField = Q<TextField>("password");
            var togglePassword = Q<Button>("toggle-password");
            if (passwordField != null && togglePassword != null)
            {
                AlignPasswordEye(passwordField, togglePassword);
                togglePassword.clicked += () =>
                {
                    bool show = passwordField.isPasswordField;
                    passwordField.isPasswordField = !show;
                    togglePassword.tooltip = show ? "Ocultar contraseña" : "Mostrar contraseña";
                    togglePassword.EnableInClassList("is-visible", show);
                    passwordField.MarkDirtyRepaint();
                    passwordField.Query<TextElement>().ForEach(element => element.MarkDirtyRepaint());
                };
            }
            Click("back", () => StudentNavigation.Go("Welcome"));
            // StudentNavigation puede abrirla en Editor aunque el perfil Android
            // todavía no tenga una Scene List; para un APK sí debe incluirse.
            Click("forgot", () => StudentNavigation.Go("ForgotPassword"));
            Click("resend-login", ApiConfig.OpenEmailVerification);
            Click("register", () => StudentNavigation.Go("Register"));
            Click("web-admin", ApiConfig.OpenWebAdmin);
            Click("submit", () => Run(async () =>
            {
                string identity = Value("identity");
                string password = Q<TextField>("password").value ?? "";
                if (string.IsNullOrWhiteSpace(identity) || string.IsNullOrEmpty(password)) throw new Exception("Completá tus credenciales.");
                var request = new LoginRequestDTO { password = password };
                if (identity.Contains("@")) request.email = identity; else request.dni = identity;
                var login = await EduQuestRuntime.Auth.LoginAsync(request);
                if (this == null) return;
                if (!login.Success) throw new Exception(login.ErrorMessage);
                if (!EduQuestRuntime.Session.IsStudent())
                {
                    EduQuestRuntime.Session.ClearSession();
                    throw new Exception("EduQuest es para estudiantes. Ingresá a EduWeb para los demás roles.");
                }
                StudentNavigation.Go("Home");
            }));
        }
        // Se centra respecto del input real, no respecto de la altura de su contenedor.
        // Se recalcula al variar la geometría (resolución, teclado, escala o rotación).
        private void AlignPasswordEye(TextField field, Button eye)
        {
            var shell = Q<VisualElement>("password-shell");
            var input = field.Q<VisualElement>(className: "unity-base-field__input");
            if (shell == null || input == null) return;
            var icon = eye.Q<VisualElement>("password-eye-icon");
            if (icon != null) icon.pickingMode = PickingMode.Ignore;
            void Align()
            {
                if (shell.panel == null || input.panel == null) return;
                var bounds = input.worldBound;
                if (bounds.width <= 0 || bounds.height <= 0 || float.IsNaN(bounds.height)) return;
                var anchor = shell.WorldToLocal(new Vector2(bounds.xMax, bounds.center.y));
                float height = eye.resolvedStyle.height;
                if (float.IsNaN(height) || height <= 0) height = 36f;
                float top = anchor.y - height * 0.5f;
                float right = shell.layout.width - anchor.x + 6f;
                if (float.IsNaN(top) || float.IsNaN(right)) return;
                if (float.IsNaN(eye.resolvedStyle.top) || Mathf.Abs(eye.resolvedStyle.top - top) > 0.1f)
                    eye.style.top = top;
                if (float.IsNaN(eye.resolvedStyle.right) || Mathf.Abs(eye.resolvedStyle.right - right) > 0.1f)
                    eye.style.right = right;
            }
            input.RegisterCallback<GeometryChangedEvent>(_ => Align());
            shell.RegisterCallback<GeometryChangedEvent>(_ => Align());
            eye.RegisterCallback<GeometryChangedEvent>(_ => Align());
            eye.schedule.Execute(Align);
        }

        private void SetupForgotPassword()
        {
            Click("back", () => StudentNavigation.Go("Login"));
            Click("send", () => Run(async () =>
            {
                var email = Value("email");
                if (string.IsNullOrWhiteSpace(email) || !email.Contains("@") || email.Length > 254)
                    throw new Exception("Ingresá un correo electrónico válido.");
                var reply = await EduQuestRuntime.Auth.ForgotPasswordAsync(email);
                if (this == null) return;
                Status(reply?.message ?? "Si existe la cuenta, recibirás un enlace de recuperación.", true);
                var note = Q<Label>("recovery-note");
                if (note != null) note.text = "Si el correo existe, revisá tu bandeja y spam. El enlace vence a los 15 minutos.";
            }));
        }
        private void SetupRegister()
        {
            Password("password"); Password("confirm-password");
            var form = Q<VisualElement>("personal-form");
            var ins = Q<DropdownField>("institution");
            var car = Q<DropdownField>("career");
            var cou = Q<DropdownField>("course");
            var submit = Q<Button>("submit");
            var availability = Q<Label>("registration-availability");
            var resendEmail = Q<TextField>("resend-email");
            var resend = Q<Button>("resend-verification");
            bool completed = false;
            int institutionGeneration = 0, courseGeneration = 0;
            void RefreshForm()
            {
                form.style.display = !completed && selectedCourse > 0 ? DisplayStyle.Flex : DisplayStyle.None;
                submit.SetEnabled(!registrationBusy && !registrationUnavailable && selectedCourse > 0 && !completed);
                ins.SetEnabled(!registrationBusy && !completed);
                car.SetEnabled(!registrationBusy && !completed && selectedInstitution > 0 && car.choices.Count > 1);
                cou.SetEnabled(!registrationBusy && !completed && selectedCareer != 0 && cou.choices.Count > 1);
                resend.SetEnabled(!registrationBusy);
            }
            void ResetCourses()
            {
                courseGeneration++;
                courses.Clear(); selectedCourse = 0;
                cou.choices = new List<string>{ "Elegí primero un nivel o carrera" };
                cou.SetValueWithoutNotify(cou.choices[0]);
            }
            void ResetCareer()
            {
                selectedCareer = 0; careers.Clear();
                car.choices = new List<string>{ "Elegí primero una institución" };
                car.SetValueWithoutNotify(car.choices[0]);
                ResetCourses(); RefreshForm();
            }
            ResetCareer();
            ins.choices = new List<string>{ "Cargando instituciones..." }; ins.SetValueWithoutNotify(ins.choices[0]);
            Click("back", () => StudentNavigation.Go("Welcome"));
            Click("resend-verification", () => Run(async () =>
            {
                if (registrationBusy) return;
                string email = (resendEmail.value ?? "").Trim().ToLowerInvariant();
                if (string.IsNullOrWhiteSpace(email) || !email.Contains("@") || email.Length > 254)
                    throw new Exception("Ingresá un correo electrónico válido para reenviar la verificación.");
                registrationBusy = true; RefreshForm();
                try
                {
                    var reply = await EduQuestRuntime.Auth.ResendVerificationAsync(email);
                    if (this != null) Status(reply?.message ?? "Si existe una cuenta pendiente, recibirás un nuevo enlace.", true);
                }
                finally { if (this != null) { registrationBusy = false; RefreshForm(); } }
            }));
            ins.RegisterValueChangedCallback(evt =>
            {
                int generation = ++institutionGeneration;
                int index = ins.index - 1;
                selectedInstitution = index >= 0 && index < institutions.Count ? institutions[index].id : 0;
                registrationUnavailable = false;
                availability.text = "";
                ResetCareer();
                if (selectedInstitution <= 0) return;
                int institutionForRequest = selectedInstitution;
                Run(async () =>
                {
                    availability.text = "Comprobando disponibilidad de inscripción...";
                    try
                    {
                        var check = await EduQuestRuntime.Auth.RegistrationStatusAsync(institutionForRequest);
                        if (this == null || generation != institutionGeneration) return;
                        registrationUnavailable = check != null && !check.available;
                        availability.text = registrationUnavailable ? check.message ?? "Inscripción no disponible." : "Inscripción disponible.";
                    }
                    catch (ApiException)
                    {
                        if (this == null || generation != institutionGeneration) return;
                        availability.text = "No se pudo comprobar la disponibilidad. Podés intentar registrarte.";
                    }
                    var list = await EduQuestRuntime.Academic.GetCareersAsync(institutionForRequest);
                    if (this == null || generation != institutionGeneration) return;
                    careers = list ?? new List<CareerDTO>();
                    car.choices = new[]{ "Seleccioná un nivel o carrera" }.Concat(careers.Select(x => x.nombre)).Concat(new[]{ "Cursos generales (sin carrera asignada)" }).ToList();
                    car.SetValueWithoutNotify(car.choices[0]); RefreshForm();
                });
            });
            car.RegisterValueChangedCallback(evt =>
            {
                int index = car.index - 1;
                selectedCareer = index >= 0 && index < careers.Count ? careers[index].id : index == careers.Count ? -1 : 0;
                ResetCourses(); RefreshForm();
                if (selectedCareer == 0) return;
                int generation = courseGeneration;
                int institutionForRequest = selectedInstitution;
                int? careerForRequest = selectedCareer == -1 ? (int?)null : selectedCareer;
                Run(async () =>
                {
                    var list = await EduQuestRuntime.Academic.GetInstitutionCoursesAsync(institutionForRequest, careerForRequest);
                    if (this == null || generation != courseGeneration) return;
                    courses = list ?? new List<CourseDTO>();
                    cou.choices = new[]{ "Seleccioná un curso" }.Concat(courses.Select(x => x.nombre + " · Turno " + CourseShiftLabel(x.shift) + " · " + x.academicYear)).ToList();
                    cou.SetValueWithoutNotify(cou.choices[0]); RefreshForm();
                    if (courses.Count == 0) Status("No hay cursos disponibles para esta selección.");
                });
            });
            cou.RegisterValueChangedCallback(evt =>
            {
                int index = cou.index - 1;
                selectedCourse = index >= 0 && index < courses.Count ? courses[index].id : 0;
                RefreshForm();
            });
            Click("submit", () => Run(async () =>
            {
                if (registrationBusy || completed || registrationUnavailable) return;
                string password = Q<TextField>("password").value ?? "";
                if (selectedInstitution == 0 || selectedCareer == 0 || selectedCourse == 0) throw new Exception("Elegí institución, nivel o carrera y curso.");
                if (new[]{Value("dni"), Value("first-name"), Value("last-name"), Value("email"), password }.Any(string.IsNullOrWhiteSpace))
                    throw new Exception("Completá todos los campos obligatorios.");
                if (password.Length < 8 || password.Length > 128) throw new Exception("La contraseña debe tener entre 8 y 128 caracteres.");
                if (password != Q<TextField>("confirm-password").value) throw new Exception("Las contraseñas no coinciden.");
                lastRegistrationEmail = Value("email").ToLowerInvariant();
                resendEmail.SetValueWithoutNotify(lastRegistrationEmail);
                var data = new RegisterStudentRequestDTO {
                    dni = Value("dni"), firstName = Value("first-name"), lastName = Value("last-name"),
                    email = lastRegistrationEmail, telefono = Value("phone"), password = password,
                    institutionId = selectedInstitution, careerId = selectedCareer == -1 ? (int?)null : selectedCareer, courseId = selectedCourse
                };
                registrationBusy = true; RefreshForm();
                try
                {
                    var result = await EduQuestRuntime.Auth.RegisterStudentAsync(data);
                    if (this == null) return;
                    if (!result.Success) throw new Exception(result.ErrorMessage);
                    completed = true;
                    Set("password", ""); Set("confirm-password", "");
                    Status(result.Data?.message ?? "Revisá tu correo para activar automáticamente tu cuenta. No necesitás aprobación institucional.", true);
                }
                finally { if (this != null) { registrationBusy = false; RefreshForm(); } }
            }));
            Run(async () =>
            {
                var list = await EduQuestRuntime.Academic.GetInstitutionsAsync();
                if (this == null) return;
                institutions = list ?? new List<InstitutionDTO>();
                ins.choices = new[]{ "Seleccioná tu institución" }.Concat(institutions.Select(x => x.nombre)).ToList();
                ins.SetValueWithoutNotify(ins.choices[0]); RefreshForm();
                if (institutions.Count == 0) Status("No hay instituciones disponibles para registrarse.");
            });
        }
    }
}
