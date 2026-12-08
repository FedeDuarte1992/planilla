var camposNumericos = [
    "Contador de máquina", "Golpes de máquina", "Bultos de 1ra", "Bultos de 2da",
    "Unidades de 1ra", "Unidades de 2da", "Descarte (bolsas)"
];

module.exports = async function (req, res) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        return res.status(405).json({ success: false, message: "Método no permitido." });
    }

    var datos = req.body;
    if (!datos || typeof datos !== "object" ||
        typeof datos.Hora !== "string" || datos.Hora.length > 30 ||
        typeof datos["Descarte (%)"] !== "string" ||
        !/^\d+(?:\.\d{2})%$/.test(datos["Descarte (%)"]) ||
        !camposNumericos.every(function (campo) {
            return typeof datos[campo] === "number" && Number.isFinite(datos[campo]);
        })) {
        return res.status(400).json({ success: false, message: "Datos de producción inválidos." });
    }

    var clave = process.env.WEB3FORMS_ACCESS_KEY;
    if (!clave) {
        return res.status(503).json({ success: false, message: "El envío por correo no está configurado." });
    }

    var envio = {
        access_key: clave,
        subject: "Cálculo de producción - " + datos.Hora,
        Hora: datos.Hora
    };
    camposNumericos.forEach(function (campo) { envio[campo] = datos[campo]; });
    envio["Descarte (%)"] = datos["Descarte (%)"];

    try {
        var respuesta = await fetch("https://api.web3forms.com/submit", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify(envio)
        });
        var resultado = await respuesta.json();
        if (!respuesta.ok || resultado.success !== true) {
            console.error("Web3Forms rechazó el envío:", respuesta.status);
            return res.status(502).json({ success: false, message: "El servicio de correo rechazó el envío." });
        }
        return res.status(200).json({ success: true });
    } catch (error) {
        console.error("Error al contactar al servicio de correo:", error.message);
        return res.status(502).json({ success: false, message: "No se pudo contactar al servicio de correo." });
    }
};
