import { useEffect, useState } from "react";
import { ref, onValue, set } from "firebase/database";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { db } from "./firebase";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const MAX_PUNTOS = 20;

export default function App() {
  const [sensores, setSensores] = useState({
    temperatura: 0,
    humedad: 0,
    luz: 0,
  });

  const [historial, setHistorial] = useState({
    labels: [],
    temperaturas: [],
    humedades: [],
  });

  const [mensajeOled, setMensajeOled] = useState("");
  const [silenciarBuzzer, setSilenciarBuzzer] = useState(false);
  const [alertaManual, setAlertaManual] = useState(false);

  useEffect(() => {
    const sensoresRef = ref(db, "estacion/sensores");
    const controlRef = ref(db, "estacion/control");

    const unsubscribeSensores = onValue(sensoresRef, (snapshot) => {
      if (!snapshot.exists()) return;

      const data = snapshot.val();
      const temp = Number(data.temperatura ?? 0);
      const hum = Number(data.humedad ?? 0);
      const luz = Number(data.luz ?? 0);

      setSensores({ temperatura: temp, humedad: hum, luz });

      const horaActual = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      setHistorial((prev) => ({
        labels: [...prev.labels.slice(-(MAX_PUNTOS - 1)), horaActual],
        temperaturas: [...prev.temperaturas.slice(-(MAX_PUNTOS - 1)), temp],
        humedades: [...prev.humedades.slice(-(MAX_PUNTOS - 1)), hum],
      }));
    });

    const unsubscribeControl = onValue(controlRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setMensajeOled(data.mensaje_oled ?? "");
        setSilenciarBuzzer(Boolean(data.silenciar_buzzer));
        setAlertaManual(Boolean(data.alerta_manual));
      }
    });

    return () => {
      unsubscribeSensores();
      unsubscribeControl();
    };
  }, []);

  const chartData = {
    labels: historial.labels,
    datasets: [
      {
        label: "Temperatura (°C)",
        data: historial.temperaturas,
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.2)",
        tension: 0.3,
        yAxisID: "y",
      },
      {
        label: "Humedad (%)",
        data: historial.humedades,
        borderColor: "#3b82f6",
        backgroundColor: "rgba(59, 130, 246, 0.2)",
        tension: 0.3,
        yAxisID: "y1",
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top",
      },
    },
    scales: {
      y: {
        type: "linear",
        display: true,
        position: "left",
        title: { display: true, text: "°C" },
      },
      y1: {
        type: "linear",
        display: true,
        position: "right",
        min: 0,
        max: 100,
        title: { display: true, text: "%" },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
  };

  const enviarMensaje = async (e) => {
    e.preventDefault();
    await set(ref(db, "estacion/control/mensaje_oled"), mensajeOled.slice(0, 42));
  };

  const toggleSilenciar = async () => {
    const nuevoValor = !silenciarBuzzer;
    setSilenciarBuzzer(nuevoValor);
    await set(ref(db, "estacion/control/silenciar_buzzer"), nuevoValor);
  };

  const toggleAlertaManual = async () => {
    const nuevoValor = !alertaManual;
    setAlertaManual(nuevoValor);
    await set(ref(db, "estacion/control/alerta_manual"), nuevoValor);
  };

  return (
    <main style={{ maxWidth: 540, margin: "0 auto", padding: 20, fontFamily: "system-ui, sans-serif" }}>
      <h1 style={{ fontSize: "1.6rem", lineHeight: 1.25, textAlign: "center", marginBottom: 20 }}>
  Estación Meteorológica
</h1>

      <section style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
        <div style={{ padding: 14, borderRadius: 10, border: "1px solid #ddd" }}>
          <div>Temperatura</div>
          <strong style={{ fontSize: 22 }}>{Number(sensores.temperatura).toFixed(1)} °C</strong>
        </div>
        <div style={{ padding: 14, borderRadius: 10, border: "1px solid #ddd" }}>
          <div>Humedad</div>
          <strong style={{ fontSize: 22 }}>{Number(sensores.humedad).toFixed(0)}%</strong>
        </div>
        <div style={{ padding: 14, borderRadius: 10, border: "1px solid #ddd" }}>
          <div>Luz</div>
          <strong style={{ fontSize: 22 }}>{sensores.luz}%</strong>
        </div>
      </section>

      <section style={{ height: 260, marginBottom: 24, padding: 12, borderRadius: 10, border: "1px solid #ddd" }}>
        <Line data={chartData} options={chartOptions} />
      </section>

      <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <form onSubmit={enviarMensaje} style={{ display: "flex", gap: 8 }}>
          <input
            type="text"
            value={mensajeOled}
            onChange={(e) => setMensajeOled(e.target.value)}
            placeholder="Mensaje para la OLED..."
            maxLength={42}
            style={{ flex: 1, padding: 10, borderRadius: 8, border: "1px solid #ccc" }}
          />
          <button type="submit" style={{ padding: "10px 14px", borderRadius: 8, cursor: "pointer" }}>
            Enviar
          </button>
        </form>

        <button
          type="button"
          onClick={toggleSilenciar}
          style={{ padding: 12, borderRadius: 8, cursor: "pointer" }}
        >
          Buzzer: {silenciarBuzzer ? "Silenciado (Activado)" : "Activo (Presiona para silenciar)"}
        </button>

        <button
          type="button"
          onClick={toggleAlertaManual}
          style={{ padding: 12, borderRadius: 8, cursor: "pointer" }}
        >
          Alerta manual: {alertaManual ? "ENCENDIDA" : "APAGADA"}
        </button>
      </section>
    </main>
  );
}