using TMPro;
using UnityEngine;

public class ContadorMonedasPartida : MonoBehaviour
{
    [SerializeField] private TMP_Text textoMonedas;
    [SerializeField] private string prefijo = "Monedas: ";

    public int MonedasPartida { get; private set; }

    private void Start()
    {
        ActualizarTexto();
    }

    public void SumarMonedas(int cantidad)
    {
        if (cantidad <= 0) return;

        MonedasPartida += cantidad;
        ActualizarTexto();
    }

    public void ReiniciarContador()
    {
        MonedasPartida = 0;
        ActualizarTexto();
    }

    private void ActualizarTexto()
    {
        if (textoMonedas != null)
        {
            textoMonedas.text = $"{prefijo}{MonedasPartida}";
        }
    }
}