const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const configuracion = require("../api/enviar.js");

function respuesta() {
    return {
        headers: {},
        setHeader(nombre, valor) { this.headers[nombre] = valor; },
        status(codigo) { this.codigo = codigo; return this; },
        json(body) { this.body = body; return this; }
    };
}

test("la función entrega la clave configurada sin cachearla y rechaza POST", (t) => {
    const anterior = process.env.WEB3FORMS_ACCESS_KEY;
    t.after(() => {
        if (anterior === undefined) delete process.env.WEB3FORMS_ACCESS_KEY;
        else process.env.WEB3FORMS_ACCESS_KEY = anterior;
    });
    process.env.WEB3FORMS_ACCESS_KEY = "clave-de-prueba";
    let res = respuesta();
    configuracion({ method: "GET" }, res);
    assert.equal(res.codigo, 200);
    assert.equal(res.body.access_key, "clave-de-prueba");
    assert.equal(res.headers["Cache-Control"], "no-store");

    res = respuesta();
    configuracion({ method: "POST" }, res);
    assert.equal(res.codigo, 405);
    assert.equal(res.headers.Allow, "GET");

    delete process.env.WEB3FORMS_ACCESS_KEY;
    res = respuesta();
    configuracion({ method: "GET" }, res);
    assert.equal(res.codigo, 503);
});

function navegador(fetch) {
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
        fetch, encodeURIComponent
    };
    vm.runInNewContext(fs.readFileSync("script.js", "utf8"), contexto);
    contexto.enviarPorEmail({
        hora: "12:00", contadorMaquina: 200, golpesMaquina: 100, bultos1: 1,
        bultos2: 0, unidades1: 80, unidades2: 0, bolsasDescarte: 0.25, porcentajeDescarte: 20
    });
    return estado;
}

test("el navegador envía los datos a Web3Forms y confirma el resultado", async () => {
    const llamadas = [];
    const estado = navegador(async (url, opciones) => {
        llamadas.push({ url, opciones });
        if (url === "/api/enviar") {
            return { ok: true, json: async () => ({ success: true, access_key: "clave-de-prueba" }) };
        }
        return { ok: true, json: async () => ({ success: true }) };
    });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(llamadas.length, 2);
    assert.equal(llamadas[1].url, "https://api.web3forms.com/submit");
    const datos = JSON.parse(llamadas[1].opciones.body);
    assert.equal(datos.access_key, "clave-de-prueba");
    assert.equal(datos.subject, "Cálculo de producción - 12:00");
    assert.equal(datos["Descarte (%)"], "20.00%");
    assert.equal(estado.className, "ok");
});

test("ofrece correo manual si falta la configuración o Web3Forms rechaza el envío", async () => {
    for (const fallo of ["configuracion", "proveedor", "red"]) {
        const llamadas = [];
        const estado = navegador(async (url) => {
            llamadas.push(url);
            if (url === "/api/enviar") {
                if (fallo === "configuracion") {
                    return { ok: false, status: 503, json: async () => ({ success: false, message: "Sin configurar" }) };
                }
                return { ok: true, json: async () => ({ success: true, access_key: "clave-de-prueba" }) };
            }
            if (fallo === "red") throw new Error("Error de red");
            return { ok: false, status: 403, json: async () => ({ success: false, message: "Rechazado" }) };
        });
        await new Promise((resolve) => setImmediate(resolve));
        assert.equal(estado.className, "error");
        assert.match(estado.hijos[1].href, /^mailto:/);
        assert.equal(llamadas.length, fallo === "configuracion" ? 1 : 2);
    }
});
