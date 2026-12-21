#!/usr/bin/env bash
# Inicia o jogo em http://localhost:3000
cd "$(dirname "$0")"
node tools/servidor.mjs 3000
