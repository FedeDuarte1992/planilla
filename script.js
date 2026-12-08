var DESTINO_EMAIL = "fededuartefilo1@gmail.com";
var resultados = [];

function leerNumero(id) {
    var valor = parseInt(document.getElementById(id).value, 10);
    return isNaN(valor) ? null : valor;
}

function calculateProduction() {
    var contadorInicial = leerNumero("initialMachineCounter");
    var contadorActual = leerNumero("currentMachineCounter");
    var bultos1 = leerNumero("quantityBags1");
    var bultos2 = leerNumero("quantityBags2");
    var bolsasDescarte = leerNumero("quantityBags");
    var tamano = parseInt(document.getElementById("diaperSize").value, 10);

    if (contadorInicial === null || contadorActual === null) {
        alert("Completá el contador inicial y el actual.");
        return;
    }
    var golpes = contadorActual - contadorInicial;
    if (golpes <= 0) {
        alert("El contador actual debe ser mayor que el contador inicial.");
        return;
    }

    var vacio1 = !bultos1, vacio2 = !bultos2, vacioD = !bolsasDescarte;
    var unidades1 = (bultos1 || 0) * tamano;
    var unidades2 = (bultos2 || 0) * tamano;
    var descarte = (bolsasDescarte || 0) * tamano;

    // Si falta exactamente un dato, se deduce del total de golpes
    if (vacio1 && !vacio2 && !vacioD) unidades1 = golpes - unidades2 - descarte;
    else if (!vacio1 && vacio2 && !vacioD) unidades2 = golpes - unidades1 - descarte;
    else if (!vacio1 && !vacio2 && vacioD) descarte = golpes - unidades1 - unidades2;

    if (unidades1 < 0 || unidades2 < 0 || descarte < 0) {
        alert("Los datos ingresados superan los golpes de máquina. Revisalos.");
        return;
    }

    var resultado = {
        id: Date.now(),
        hora: new Date().toLocaleTimeString("es-AR"),
        contadorMaquina: contadorActual,
        bultos1: Math.round(unidades1 / tamano * 100) / 100,
        bultos2: Math.round(unidades2 / tamano * 100) / 100,
        golpesMaquina: golpes,
        unidades1: unidades1,
        unidades2: unidades2,
        bolsasDescarte: Math.round(descarte / tamano * 100) / 100,
        descarte: descarte,
        porcentajeDescarte: descarte / golpes * 100
    };

    resultados.push(resultado);
    var controles = mostrarResultado(resultado);
    mostrarCuadro(resultado, controles);
    enviarPorEmail(resultado);
}

var STORAGE_KEY = "planilla_registros";

function leerGuardados() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch (e) {
        return [];
    }
}

function escribirGuardados(lista) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
}

function actualizarContador() {
    document.getElementById("registrosCount").textContent =
        document.getElementById("resultBody").rows.length;
}

function crearBoton(texto, clase, onclick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "small-btn " + clase;
    b.textContent = texto;
    b.onclick = onclick;
    return b;
}

function mostrarResultado(r, guardado) {
    var tbody = document.getElementById("resultBody");
    var tr = tbody.insertRow(0);
    var guardando = false;
    var cuadro = null;
    var botonCuadro = null;

    [r.hora, r.contadorMaquina, r.golpesMaquina, r.bultos1, r.bultos2,
        r.unidades1, r.unidades2, r.bolsasDescarte,
        r.porcentajeDescarte.toFixed(2) + "%"].forEach(function (valor) {
        tr.insertCell(-1).textContent = valor;
    });

    var estado = tr.insertCell(-1);
    var acciones = tr.insertCell(-1);
    acciones.className = "acciones";

    function pintar() {
        estado.textContent = guardando ? "Guardando..." : guardado ? "Guardado" :
            r.pendienteDb ? "Solo en dispositivo" : "Sin guardar";
        acciones.innerHTML = "";
        if (!guardado) {
            var botonTabla = crearBoton("Guardar", "save-btn", guardar);
            botonTabla.disabled = guardando;
            acciones.appendChild(botonTabla);
        }
        if (botonCuadro) {
            botonCuadro.textContent = guardando ? "Guardando..." : guardado ? "Guardado" :
                r.pendienteDb ? "Reintentar guardar" : "Guardar";
            botonCuadro.disabled = guardando || guardado;
        }
        var botonEliminar = crearBoton("Eliminar", "delete-btn", function () {
            escribirGuardados(leerGuardados().filter(function (g) { return g.id !== r.id; }));
            dbEliminar(r.id);
            resultados = resultados.filter(function (item) { return item !== r; });
            tr.remove();
            if (cuadro) cuadro.remove();
            actualizarContador();
        });
        botonEliminar.disabled = guardando;
        acciones.appendChild(botonEliminar);
    }

    function guardar() {
        if (guardando || guardado) return;
        r.pendienteDb = true;
        try {
            var lista = leerGuardados().filter(function (item) { return item.id !== r.id; });
            lista.push(r);
            escribirGuardados(lista);
        } catch (err) {
            mostrarEstadoDb("No se pudo guardar en este dispositivo: " + err.message, false);
            return;
        }
        guardando = true;
        pintar();
        dbGuardar(r).then(function (exito) {
            guardando = false;
            if (exito) {
                guardado = true;
                delete r.pendienteDb;
                try {
                    var lista = leerGuardados().filter(function (item) { return item.id !== r.id; });
                    lista.push(r);
                    escribirGuardados(lista);
                } catch (err) {
                    mostrarEstadoDb("Guardado en la base de datos, pero no en este dispositivo: " + err.message, false);
                }
            }
            pintar();
        });
    }

    pintar();
    actualizarContador();
    return {
        agregarAlCuadro: function (elemento) {
            cuadro = elemento;
            botonCuadro = crearBoton("Guardar", "save-btn", guardar);
            cuadro.appendChild(botonCuadro);
            pintar();
        }
    };
}

function mostrarCuadro(r, controles) {
    var cont = document.getElementById("lastResult");
    cont.innerHTML = "";
    var card = document.createElement("div");
    card.className = "result-card";
    [
        ["Hora", r.hora],
        ["Contador de máquina", r.contadorMaquina],
        ["Golpes de máquina", r.golpesMaquina],
        ["Bultos de 1ra", r.bultos1],
        ["Bultos de 2da", r.bultos2],
        ["Unidades de 1ra", r.unidades1],
        ["Unidades de 2da", r.unidades2],
        ["Descarte (bolsas)", r.bolsasDescarte],
        ["Descarte (%)", r.porcentajeDescarte.toFixed(2) + "%"]
    ].forEach(function (f) {
        var row = document.createElement("div");
        row.className = "result-row";
        var k = document.createElement("span");
        k.textContent = f[0];
        var v = document.createElement("strong");
        v.textContent = f[1];
        row.appendChild(k);
        row.appendChild(v);
        card.appendChild(row);
    });
    controles.agregarAlCuadro(card);
    cont.appendChild(card);
}

// Base de datos gratuita (Supabase). Si no se configuran, solo se usa el almacenamiento del navegador.
var SUPABASE_URL = "https://lcshvnmwcgnfukykrfwi.supabase.co";
var SUPABASE_KEY = "sb_publishable_CEjmDJGCY6aEX48hnXAkfQ_OTLy1tFV";

function dbActiva() {
    return !!(SUPABASE_URL && SUPABASE_KEY);
}

function dbFetch(path, opciones) {
    opciones = opciones || {};
    opciones.headers = Object.assign({
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json"
    }, opciones.headers || {});
    // Las claves nuevas (sb_publishable_...) no son JWT y solo van en "apikey"
    if (SUPABASE_KEY.indexOf("sb_") !== 0) {
        opciones.headers["Authorization"] = "Bearer " + SUPABASE_KEY;
    }
    return fetch(SUPABASE_URL + "/rest/v1/registros" + path, opciones).then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp;
    });
}

function mostrarEstadoDb(texto, ok) {
    var el = document.getElementById("dbStatus");
    el.className = ok ? "ok" : "error";
    el.textContent = texto;
}

function dbGuardar(r) {
    if (!dbActiva()) {
        mostrarEstadoDb("La base de datos no está configurada. Queda en este dispositivo.", false);
        return Promise.resolve(false);
    }
    mostrarEstadoDb("Guardando en la base de datos...", true);
    var datos = Object.assign({}, r);
    delete datos.pendienteDb;
    return dbFetch("", {
        method: "POST",
        headers: { "Prefer": "resolution=merge-duplicates" },
        body: JSON.stringify({ id: r.id, data: datos })
    }).then(function () {
        mostrarEstadoDb("Guardado en la base de datos.", true);
        return true;
    }).catch(function (err) {
        mostrarEstadoDb("No se pudo guardar en la base de datos (" + err.message + "). Queda en este dispositivo.", false);
        return false;
    });
}

function dbEliminar(id) {
    if (!dbActiva()) return;
    dbFetch("?id=eq." + encodeURIComponent(id), { method: "DELETE" }).catch(function () {});
}

function dbListar() {
    return dbFetch("?select=data&order=id.asc").then(function (resp) {
        return resp.json();
    }).then(function (filas) {
        return filas.map(function (f) { return f.data; });
    });
}

function cargarGuardados() {
    var locales = leerGuardados();
    locales.forEach(function (r) { mostrarResultado(r, !r.pendienteDb); });
    if (!dbActiva()) return;

    dbListar().then(function (remotos) {
        var ids = {};
        locales.forEach(function (r) { ids[r.id] = true; });
        var nuevos = remotos.filter(function (r) { return !ids[r.id]; });
        if (!nuevos.length) return;
        escribirGuardados(locales.concat(nuevos));
        nuevos.forEach(function (r) { mostrarResultado(r, true); });
    }).catch(function () {});
}

var CLAVE_CONTADOR = "planilla_contador_inicial";

function recordarContadorInicial() {
    var campo = document.getElementById("initialMachineCounter");
    var guardado = localStorage.getItem(CLAVE_CONTADOR);
    if (guardado !== null) campo.value = guardado;
    campo.addEventListener("input", function () {
        localStorage.setItem(CLAVE_CONTADOR, campo.value);
    });
}

document.addEventListener("DOMContentLoaded", function () {
    recordarContadorInicial();
    cargarGuardados();
});

function textoResultado(r) {
    return "Hora: " + r.hora +
        "\nContador de máquina: " + r.contadorMaquina +
        "\nGolpes de máquina: " + r.golpesMaquina +
        "\nBultos de 1ra: " + r.bultos1 +
        "\nBultos de 2da: " + r.bultos2 +
        "\nUnidades de 1ra: " + r.unidades1 +
        "\nUnidades de 2da: " + r.unidades2 +
        "\nDescarte (bolsas): " + r.bolsasDescarte +
        "\nDescarte (%): " + r.porcentajeDescarte.toFixed(2) + "%";
}

function enviarPorEmail(r) {
    var estado = document.getElementById("sendStatus");
    estado.className = "";
    estado.textContent = "Enviando por mail...";

    var datos = {
        Hora: r.hora,
        "Contador de máquina": r.contadorMaquina,
        "Golpes de máquina": r.golpesMaquina,
        "Bultos de 1ra": r.bultos1,
        "Bultos de 2da": r.bultos2,
        "Unidades de 1ra": r.unidades1,
        "Unidades de 2da": r.unidades2,
        "Descarte (bolsas)": r.bolsasDescarte,
        "Descarte (%)": r.porcentajeDescarte.toFixed(2) + "%"
    };
    fetch("/api/enviar").then(function (resp) {
        return resp.json().then(function (data) {
            if (!resp.ok || data.success !== true || typeof data.access_key !== "string" || !data.access_key) {
                throw new Error(data.message || "No se pudo obtener la configuración del correo.");
            }
            datos.access_key = data.access_key;
            datos.subject = "Cálculo de producción - " + r.hora;
            return fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Accept": "application/json" },
                body: JSON.stringify(datos)
            });
        });
    }).then(function (resp) {
        return resp.json().then(function (data) {
            if (!resp.ok || data.success !== true) {
                throw new Error(data.message || ("HTTP " + resp.status));
            }
            estado.className = "ok";
            estado.textContent = "Resultado enviado por mail.";
        });
    }).catch(function (err) {
        estado.className = "error";
        estado.innerHTML = "";
        estado.appendChild(document.createTextNode("No se pudo enviar (" + err.message + "). "));
        var a = document.createElement("a");
        a.href = "mailto:" + DESTINO_EMAIL + "?subject=" + encodeURIComponent("Cálculo de producción") +
            "&body=" + encodeURIComponent(textoResultado(r));
        a.textContent = "Enviar desde mi app de mail";
        estado.appendChild(a);
    });
}
