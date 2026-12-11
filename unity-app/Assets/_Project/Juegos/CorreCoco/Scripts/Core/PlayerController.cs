using UnityEngine;
using UnityEngine.EventSystems;

/// <summary>
/// Controla el movimiento del personaje: avance horizontal automático + salto por toque.
/// Compatible con ambos sistemas de Input (Legacy e Input System) y adaptado al Animator Controller existente.
/// </summary>
[RequireComponent(typeof(Rigidbody2D))]
public class PlayerController : MonoBehaviour
{
    [Header("Movimiento horizontal")]
    [SerializeField] private bool movimientoAutomatico = true;
    [SerializeField] private float velocidadHorizontal = 4f;

    [Header("Salto")]
    [SerializeField] private float fuerzaSalto = 3f;
    [Tooltip("Punto vacío ubicado en los pies del personaje, usado para detectar el suelo")]
    [SerializeField] private Transform puntoChequeoSuelo;
    [SerializeField] private float radioChequeoSuelo = 0.15f;
    [SerializeField] private LayerMask capaSuelo;

    [Header("Bloqueo de salto en UI")]
    [Tooltip("Panel de accesorios que pausa y bloquea el salto al abrirse")]
    [SerializeField] private GameObject accessoryPanelRoot;

    // Referencia opcional a SonidoPersonaje para reproducir el salto desde código si no usás Animation Event
    [Header("Audio (opcional)")]
    [Tooltip("Opcional: si se asigna y no usás Animation Event en el clip de salto, dispara el SFX al saltar")]
    [SerializeField] private SonidoPersonaje sonidoPersonaje;

    [Header("Animación (opcional)")]
    [SerializeField] private Animator animator;

    private Rigidbody2D rb;
    private bool estaEnSuelo;
    private static readonly int HashSaltando = Animator.StringToHash("Saltando");
    private static readonly int HashCorriendo = Animator.StringToHash("Corriendo");

    private void Awake()
    {
        rb = GetComponent<Rigidbody2D>();
    }

    private void Update()
    {
        bool juegoPausado = GameManager.Instancia != null && GameManager.Instancia.JuegoPausado;
        bool panelAccesoriosAbierto = accessoryPanelRoot != null && accessoryPanelRoot.activeSelf;

        // Si el juego está pausado o el panel de accesorios está abierto, corta el loop de correr
        if (juegoPausado || panelAccesoriosAbierto)
        {
            if (sonidoPersonaje != null)
            {
                sonidoPersonaje.ActualizarSonidoCorrer(false, false);
            }

            if (juegoPausado)
                return;
        }

        DetectarSuelo();
        LeerInputDeSalto();
        ActualizarProgresoDeNivel();

        if (animator != null)
        {
            animator.SetBool(HashCorriendo, movimientoAutomatico);
        }
    }

    private void FixedUpdate()
    {
        if (GameManager.Instancia != null && GameManager.Instancia.JuegoPausado)
            return;

        if (movimientoAutomatico)
        {
            rb.linearVelocity = new Vector2(velocidadHorizontal, rb.linearVelocity.y);
        }
    }

    public void AlTerminarPartida()
    {
        movimientoAutomatico = false;

        if (sonidoPersonaje != null)
        {
            sonidoPersonaje.DetenerSonidoCorrer();
        }
    }

    private void DetectarSuelo()
    {
        if (puntoChequeoSuelo == null) return;

        estaEnSuelo = Physics2D.OverlapCircle(puntoChequeoSuelo.position, radioChequeoSuelo, capaSuelo);

        // Pausa o reanuda el loop de correr según si el personaje está apoyado en el suelo
        if (sonidoPersonaje != null)
        {
            bool panelAccesoriosAbierto = accessoryPanelRoot != null && accessoryPanelRoot.activeSelf;
            sonidoPersonaje.ActualizarSonidoCorrer(!panelAccesoriosAbierto && estaEnSuelo, !panelAccesoriosAbierto && movimientoAutomatico);
        }
    }

    private void LeerInputDeSalto()
    {
        // Evita que el clic/toque sobre la UI (o abrir el panel de accesorios) dispare un salto en el mismo frame
        bool panelAccesoriosAbierto = accessoryPanelRoot != null && accessoryPanelRoot.activeSelf;
        bool punteroSobreUi = EventSystem.current != null && EventSystem.current.IsPointerOverGameObject();
        if (panelAccesoriosAbierto || punteroSobreUi)
            return;

        bool sePresionoToque = false;

#if ENABLE_INPUT_SYSTEM
        if (UnityEngine.InputSystem.Mouse.current != null && UnityEngine.InputSystem.Mouse.current.leftButton.wasPressedThisFrame)
            sePresionoToque = true;
        if (UnityEngine.InputSystem.Touchscreen.current != null && UnityEngine.InputSystem.Touchscreen.current.primaryTouch.press.wasPressedThisFrame)
            sePresionoToque = true;
#endif

        if (!sePresionoToque)
        {
            try
            {
                sePresionoToque = Input.GetMouseButtonDown(0) || (Input.touchCount > 0 && Input.GetTouch(0).phase == TouchPhase.Began);
            }
            catch
            {
                // Evita excepciones si el gestor clásico está inhabilitado
            }
        }

        if (sePresionoToque && estaEnSuelo)
        {
            rb.linearVelocity = new Vector2(rb.linearVelocity.x, 0f);
            rb.AddForce(Vector2.up * fuerzaSalto, ForceMode2D.Impulse);

            // Si ya tenés un Animation Event en el clip de salto llamando a ReproducirSonidoSalto(),
            // dejá este campo en None en el Inspector para no reproducir el audio dos veces.
            if (sonidoPersonaje != null)
                sonidoPersonaje.ReproducirSonidoSalto();

            if (animator != null)
                animator.SetTrigger(HashSaltando);
        }
    }

    private void ActualizarProgresoDeNivel()
    {
        if (GameManager.Instancia != null)
        {
            GameManager.Instancia.ActualizarDistancia(transform.position.x);
        }
    }

    private void OnTriggerEnter2D(Collider2D otro)
    {
        if (otro.CompareTag("ZonaDeCaida"))
        {
            GameManager.Instancia?.PerderVida();
        }
    }

    private void OnDrawGizmosSelected()
    {
        if (puntoChequeoSuelo != null)
        {
            Gizmos.color = Color.red;
            Gizmos.DrawWireSphere(puntoChequeoSuelo.position, radioChequeoSuelo);
        }
    }
}