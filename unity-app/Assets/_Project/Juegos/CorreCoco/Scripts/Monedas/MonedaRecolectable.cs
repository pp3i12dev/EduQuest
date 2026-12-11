using UnityEngine;

[RequireComponent(typeof(Collider2D))]
public class MonedaRecolectable : MonoBehaviour
{
    [Header("Valor y recolección")]
    [SerializeField] private int valorMonedas = 1;

    [Header("Sonido (en objeto que NO se desactive)")]
    [SerializeField] private AudioSource audioSource;
    [SerializeField] private string nombreObjetoAudio = "SonidoMoneda";
    [SerializeField] private AudioClip clipRecoleccion;
    [Range(0f, 1f)][SerializeField] private float volumen = 1f;

    private bool recolectada;
    private ContadorMonedasPartida contador;

    private void Awake()
    {
        contador = FindFirstObjectByType<ContadorMonedasPartida>();

        if (audioSource == null && !string.IsNullOrWhiteSpace(nombreObjetoAudio))
        {
            GameObject objAudio = GameObject.Find(nombreObjetoAudio);
            if (objAudio != null)
            {
                audioSource = objAudio.GetComponent<AudioSource>();
            }
        }

        if (audioSource == null)
        {
            audioSource = FindFirstObjectByType<AudioSource>();
        }
    }

    private void Reset()
    {
        GetComponent<Collider2D>().isTrigger = true;
    }

    private void OnTriggerEnter2D(Collider2D otro)
    {
        if (recolectada) return;

        if (otro.GetComponent<PlayerController>() != null || otro.CompareTag("Player"))
        {
            recolectada = true;

            if (contador != null)
            {
                contador.SumarMonedas(valorMonedas);
            }

            if (audioSource != null && clipRecoleccion != null)
            {
                audioSource.PlayOneShot(clipRecoleccion, volumen);
            }

            gameObject.SetActive(false);
        }
    }
}