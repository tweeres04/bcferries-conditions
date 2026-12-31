FROM alpine

RUN apk add --no-cache curl postgresql-client tzdata

COPY crontab /etc/crontabs/root
COPY restore-test.sh /usr/local/bin/

CMD ["crond", "-f", "-d", "2"]
