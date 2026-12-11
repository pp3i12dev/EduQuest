using TMPro;
using UnityEngine;
using UnityEngine.SceneManagement;

[RequireComponent(typeof(Collider2D))]
public class FinPartidaBandera : MonoBehaviour
{
    [Header("UI de fin de partida")]
    [SerializeField] private GameObject panelFinPartida;
    [SerializeField] private TMP_Text textoTotalMonedas;
    [SerializeField] private string prefijoTotal = "Monedas recolectadas: ";

    [Header("Audio a detener al cerrar")]
    [SerializeField] private AudioSource[] audiosADetenerAlCerrar;

    private bool partidaTerminada;
    private ContadorMonedasPartida contadorMonedas;

    private void Awake()
    {
        contadorMonedas = FindFirstObjectByType<ContadorMonedasPartida>();

        if (panelFinPartida != null)
        {
            panelFinPartida.SetActive(false);
        }
    }

    private void OnDestroy()
    {
        Time.timeScale = 1f;
    }

    private void OnTriggerEnter2D(Collider2D otro)
    {
        if (partidaTerminada) return;

        PlayerController player = otro.GetComponent<PlayerController>();
        if (player == null)
        {
            player = otro.GetComponentInParent<PlayerController>();
        }

        if (player != null || otro.CompareTag("Player"))
        {
            partidaTerminada = true;

            if (player == null)
            {
                player = FindFirstObjectByType<PlayerController>();
            }

            if (player != null)
            {
                player.AlTerminarPartida();
            }

            if (audiosADetenerAlCerrar != null)
            {
                for (int i = 0; i < audiosADetenerAlCerrar.Length; i++)
                {
                    if (audiosADetenerAlCerrar[i] != null && audiosADetenerAlCerrar[i].isPlaying)
                    {
                        audiosADetenerAlCerrar[i].Stop();
                    }
                }
            }

            AudioSource[] todosLosAudios = FindObjectsByType<AudioSource>(FindObjectsSortMode.None);
            for (int i = 0; i < todosLosAudios.Length; i++)
            {
                if (todosLosAudios[i] != null && todosLosAudios[i].isPlaying)
                {
                    todosLosAudios[i].Stop();
                }
            }

            int total = contadorMonedas != null ? contadorMonedas.MonedasPartida : 0;

            if (textoTotalMonedas != null)
            {
                textoTotalMonedas.text = $"{prefijoTotal}{total}";
            }

            if (panelFinPartida != null)
            {
                panelFinPartida.SetActive(true);
            }

            Time.timeScale = 0f;
        }
    }

    public void ReiniciarNivel()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }
}