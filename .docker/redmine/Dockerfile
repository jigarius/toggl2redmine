FROM redmine:7.0

ENV LANG=en_us

RUN apt update -qq > /dev/null \
  && apt install -qqy build-essential make vim less > /dev/null

# The base image skips the development and test gem groups, but this
# environment runs Redmine in development mode and runs the tests.
RUN bundle config unset --local without

CMD ["rails", "server", "-b", "0.0.0.0"]
