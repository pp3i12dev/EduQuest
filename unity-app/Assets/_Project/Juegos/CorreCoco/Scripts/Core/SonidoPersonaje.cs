using UnityEngine;

/// <summary>
/// Maneja los efectos de sonido del personaje. Requiere 2 componentes AudioSource
/// en el mismo GameObject "Jugador":
/// - audioLoop: Loop = true, para el sonido de correr (continuo).
/// - audioSFX: Loop = false, para sonidos puntuales (salto).
/// </summary>
public class SonidoPersonaje : MonoBehaviour
{
    [Header("Fuentes de audio (2 AudioSource distintos en el Inspector)")]
    [SerializeField] private AudioSource audioLoop;
    [SerializeField] private AudioSource audioSFX;

    [Header("Clips")]
    [SerializeField] private AudioClip clipCorrer;
    [SerializeField] private AudioClip clipSalto;

    /// <summary>
    /// Mantiene el sonido de correr en bucle solo cuando el personaje está en el suelo y avanzando.
    /// Si deja el suelo (por ejemplo al saltar o caer), pausa el loop.
    /// </summary>
    public void ActualizarSonidoCorrer(bool enSuelo, bool corriendo)
    {
        if (audioLoop == null || clipCorrer == null)
            return;

        if (enSuelo && corriendo)
        {
            if (audioLoop.clip != clipCorrer)
                audioLoop.clip = clipCorrer;

            audioLoop.loop = true;

            if (!audioLoop.isPlaying)
                audioLoop.Play();
        }
        else
        {
            if (audioLoop.isPlaying)
                audioLoop.Pause();
        }
    }

    /// <summary>
    /// Detiene por completo el loop de correr al finalizar la partida.
    /// </summary>
    public void DetenerSonidoCorrer()
    {
        if (audioLoop == null)
            return;

        audioLoop.loop = false;
        audioLoop.Stop();
    }

    private void Start()
    {
        if (audioLoop != null && clipCorrer != null)
        {
            audioLoop.clip = clipCorrer;
            audioLoop.loop = true;
            audioLoop.Play();
        }
    }

    private void OnEnable()
    {
        if (GameManager.Instancia == null) return;
        // GameManager.Instancia.OnPreguntaAbierta += PausarLoop;
        // GameManager.Instancia.OnPreguntaCerrada += ReanudarLoop;
    }

    private void OnDisable()
    {
        if (GameManager.Instancia == null) return;
        // GameManager.Instancia.OnPreguntaAbierta -= PausarLoop;
        // GameManager.Instancia.OnPreguntaCerrada -= ReanudarLoop;
    }

    public void PausarLoop()
    {
        if (audioLoop != null)
            audioLoop.Pause();
    }

    public void ReanudarLoop()
    {
        if (audioLoop != null && clipCorrer != null)
            audioLoop.UnPause();
    }

    /// <summary>Reproduce el efecto de salto (desde Animation Event o llamado al saltar)</summary>
    public void ReproducirSonidoSalto()
    {
        if (audioSFX != null && clipSalto != null)
            audioSFX.PlayOneShot(clipSalto);
    }
}