#!/bin/bash
cd ..
if [ ! -d ./.buildResults ]; then
  mkdir -p ./.buildResults;
else
  rm -R ./.buildResults
  mkdir -p ./.buildResults
fi
cd ./server
go build

mv ./connect ../.buildResults 
cp -R ./cert ../.buildResults/cert

cd ../webrtc.html.client

npm run build

cp -R ./dist ../.buildResults/web


cd ../board.html.client

npm run build

cp -R ./dist ../.buildResults/board

mkdir ../.buildResults/clover-db
