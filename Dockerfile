FROM mongo:7

ENV MONGO_INITDB_DATABASE=french_srs

EXPOSE 27017

CMD ["mongod", "--bind_ip_all", "--port", "27017"]
