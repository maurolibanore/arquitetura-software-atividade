require("dotenv").config();

const express = require("express");
const axios = require("axios");
const mongoose = require("mongoose");
const connectDB = require("./db");

const app = express();

const PEDIDOS_URL =
    process.env.PEDIDOS_URL || "http://localhost:3002";

const STATUS_VALIDOS = [
    "PREPARANDO",
    "ENVIADO",
    "EM_TRANSITO",
    "ENTREGUE",
    "CANCELADO"
];

function gerarCodigoRastreio() {
    const aleatorio = Math.random().toString(36).substring(2, 10).toUpperCase();
    return `BR${aleatorio}`;
}

app.use(express.json());

connectDB();

const entregaSchema = new mongoose.Schema({
    pedido_id: String,
    endereco: String,
    codigo_rastreio: String,
    status: {
        type: String,
        enum: STATUS_VALIDOS,
        default: "PREPARANDO"
    }
});

const Entrega = mongoose.model("Entrega", entregaSchema);

app.get("/entregas", async (req, res) => {
    try {
        const resultado = await Entrega.find().sort({ _id: 1 });
        res.json(resultado);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao buscar entregas" });
    }
});

app.get("/entregas/pedido/:pedidoId", async (req, res) => {
    try {
        const entregas = await Entrega.find({
            pedido_id: req.params.pedidoId
        }).sort({ _id: 1 });

        res.json(entregas);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao buscar entregas do pedido" });
    }
});

app.get("/entregas/:id", async (req, res) => {
    try {
        const entrega = await Entrega.findById(req.params.id);
        if (!entrega) {
            return res.status(404).json({ erro: "Entrega não encontrada" });
        }
        res.json(entrega);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao buscar entrega" });
    }
});

app.post("/entregas", async (req, res) => {
    const { pedido_id, endereco } = req.body;

    if (!pedido_id || !endereco) {
        return res.status(400).json({
            erro: "pedido_id e endereco são obrigatórios"
        });
    }

    try {
        await axios.get(`${PEDIDOS_URL}/pedidos/${pedido_id}`, {
            timeout: 3000
        });

        const entrega = await Entrega.create({
            pedido_id,
            endereco,
            codigo_rastreio: gerarCodigoRastreio(),
            status: "PREPARANDO"
        });

        res.status(201).json(entrega);
    } catch (erro) {
        if (erro.response?.status === 404) {
            return res.status(400).json({ erro: "Pedido não encontrado" });
        }
        if (erro.code === "ECONNREFUSED" || erro.code === "ECONNABORTED") {
            return res.status(503).json({ erro: "Serviço de Pedidos indisponível" });
        }
        return res.status(500).json({ erro: "Erro ao criar entrega" });
    }
});

app.put("/entregas/:id/status", async (req, res) => {
    const { status } = req.body;

    if (!STATUS_VALIDOS.includes(status)) {
        return res.status(400).json({
            erro: `Status inválido. Use um de: ${STATUS_VALIDOS.join(", ")}`
        });
    }

    try {
        const entrega = await Entrega.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );

        if (!entrega) {
            return res.status(404).json({ erro: "Entrega não encontrada" });
        }

        res.json(entrega);
    } catch (erro) {
        res.status(500).json({ erro: "Erro ao atualizar status" });
    }
});

app.listen(3004, () => {
    console.log("Entregas rodando na porta 3004");
});