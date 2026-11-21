#!/bin/sh
# Pushes the current build to production.
echo "deploy.sh $*" >> "${STUB_LOG:-/dev/null}"
echo "deployed to $1"
