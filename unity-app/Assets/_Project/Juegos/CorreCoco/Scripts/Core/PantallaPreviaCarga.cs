using System.Collections;
using UnityEngine;
using UnityEngine.SceneManagement;

public class PantallaPreviaCarga : MonoBehaviour
{
    [SerializeField] private string nombreEscenaJuego;
    [SerializeField] private float duracionSegundos = 2.5f;

    private void Start()
    {
        StartCoroutine(EsperarYCargar());
    }

    private IEnumerator EsperarYCargar()
    {
        float espera = Mathf.Clamp(duracionSegundos, 2f, 3f);
        yield return new WaitForSeconds(espera);

        if (!string.IsNullOrWhiteSpace(nombreEscenaJuego))
        {
            SceneManager.LoadScene(nombreEscenaJuego);
        }
    }
}