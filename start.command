#!/bin/bash
cd "$(dirname "$0")" || exit 1

OPEN=1 node server.mjs
echo
echo "Server stopped. Press Enter to close."
read -r
