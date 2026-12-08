module.exports = function (req, res) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");
        return res.status(405).json({ success: false, message: "Método no permitido." });
    }

    var clave = process.env.WEB3FORMS_ACCESS_KEY;
    if (!clave) {
        return res.status(503).json({ success: false, message: "El envío por correo no está configurado." });
    }

    return res.status(200).json({ success: true, access_key: clave });
};
