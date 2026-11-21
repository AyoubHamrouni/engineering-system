#!/bin/sh
# usage: ./test.sh <package>
cd "packages/$1" && PYTHONPATH=../../libs python3 -m unittest discover -s tests -t .
