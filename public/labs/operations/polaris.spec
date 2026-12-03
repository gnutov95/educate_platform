Name: polaris-agent
Version: 1.4.0
Release: 2
Summary: Satl Academy training agent
License: MIT
BuildArch: noarch

%description
A local RPM packaging exercise.

%install
install -d "%{buildroot}%{_bindir}" "%{buildroot}%{_sysconfdir}"
printf '%%s\n' '#!/bin/sh' 'echo polaris 1.4.0' > "%{buildroot}%{_bindir}/polaris"
printf 'worker=1\n' > "%{buildroot}%{_sysconfdir}/polaris.conf"
chmod 0755 "%{buildroot}%{_bindir}/polaris"

%files
%{_bindir}/polaris
%config(noreplace) %{_sysconfdir}/polaris.conf
