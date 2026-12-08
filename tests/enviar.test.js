const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const enviar = require("../api/enviar.js");

const datos = {
    Hora: "12:00",
    "Contador de máquina": 200,
    "Golpes de máquina": 100,
    "Bultos de 1ra": 1,
    "Bultos de 2da": 0,
    "Unidades de 1ra": 80,
    "Unidades de 2da": 0,
    "Descarte (bolsas)": 0.25,
    "Descarte (%)": "20.00%"
};

function respuesta() {
    return {
        headers: {},
        setHeader(nombre, valor) { this.headers[nombre] = valor; },
        status(codigo) { this.codigo = codigo; return this; },
        json(body) { this.body = body; return this; }
    };
}

test("envía solo los campos previstos y confirma la respuesta del proveedor", async (t) => {
    const claveAnterior = process.env.WEB3FORMS_ACCESS_KEY;
    process.env.WEB3FORMS_ACCESS_KEY = "clave-de-prueba";
    t.after(() => {
        if (claveAnterior === undefined) delete process.env.WEB3FORMS_ACCESS_KEY;
        else process.env.WEB3FORMS_ACCESS_KEY = claveAnterior;
    });
    const fetch = t.mock.method(globalThis, "fetch", async () => ({
        ok: true, json: async () => ({ success: true })
    }));
    const res = respuesta();
    await enviar({ method: "POST", body: { ...datos, access_key: "otra", subject: "otro" } }, res);

    assert.equal(res.codigo, 200);
    assert.equal(res.body.success, true);
    const [url, opciones] = fetch.mock.calls[0].arguments;
    assert.equal(url, "https://api.web3forms.com/submit");
    const cuerpo = JSON.parse(opciones.body);
    assert.equal(cuerpo.access_key, "clave-de-prueba");
    assert.equal(cuerpo.subject, "Cálculo de producción - 12:00");
    assert.equal(cuerpo["Descarte (%)"], "20.00%");
});

test("informa errores de configuración, datos y proveedor", async (t) => {
    const claveAnterior = process.env.WEB3FORMS_ACCESS_KEY;
    delete process.env.WEB3FORMS_ACCESS_KEY;
    t.after(() => {
        if (claveAnterior === undefined) delete process.env.WEB3FORMS_ACCESS_KEY;
        else process.env.WEB3FORMS_ACCESS_KEY = claveAnterior;
    });
    let res = respuesta();
    await enviar({ method: "POST", body: datos }, res);
    assert.equal(res.codigo, 503);
    res = respuesta();
    await enviar({ method: "POST", body: { ...datos, "Golpes de máquina": "100" } }, res);
    assert.equal(res.codigo, 400);
    res = respuesta();
    await enviar({ method: "GET" }, res);
    assert.equal(res.codigo, 405);

    process.env.WEB3FORMS_ACCESS_KEY = "clave-de-prueba";
    t.mock.method(globalThis, "fetch", async () => ({
        ok: true, status: 200, json: async () => ({ success: false })
    }));
    t.mock.method(console, "error", () => {});
    res = respuesta();
    await enviar({ method: "POST", body: datos }, res);
    assert.equal(res.codigo, 502);
    assert.equal(res.body.success, false);
});

test("el navegador ofrece correo manual si el servidor no confirma el envío", async () => {
    const estado = {
        className: "", textContent: "", innerHTML: "", hijos: [],
        appendChild(hijo) { this.hijos.push(hijo); }
    };
    const contexto = {
        document: {
            addEventListener() {},
            getElementById() { return estado; },
            createTextNode(texto) { return texto; },
            createElement() { return {}; }
        },
        fetch: async (url) => {
            assert.equal(url, "/api/enviar");
            return { ok: false, status: 503, json: async () => ({ success: false, message: "Sin configurar" }) };
        },
        encodeURIComponent
    };
    vm.runInNewContext(fs.readFileSync("script.js", "utf8"), contexto);
    contexto.enviarPorEmail({
        hora: "12:00", contadorMaquina: 200, golpesMaquina: 100, bultos1: 1,
        bultos2: 0, unidades1: 80, unidades2: 0, bolsasDescarte: 0.25, porcentajeDescarte: 20
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(estado.className, "error");
    assert.match(estado.hijos[1].href, /^mailto:/);
});
