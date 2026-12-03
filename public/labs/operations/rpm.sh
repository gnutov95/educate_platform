#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
docker run --rm -i docker.io/library/fedora:43 bash -euc '
  dnf -qy install rpm-build
  cat > /tmp/polaris.spec
  rpmbuild --define "_topdir /tmp/build" -bb /tmp/polaris.spec
  package=/tmp/build/RPMS/noarch/polaris-agent-1.4.0-2.noarch.rpm
  test "$(rpm -qp --qf "%{NAME} %{VERSION}-%{RELEASE} %{ARCH}" "$package")" = "polaris-agent 1.4.0-2 noarch"
  rpm -qplv "$package"
  rpm -U "$package"
  test "$(polaris)" = "polaris 1.4.0"
  test "$(stat -c "%a" /etc/polaris.conf)" = 644
  printf "Готово: RPM собран, установлен и запущен в контейнере.\n"
' < polaris.spec
