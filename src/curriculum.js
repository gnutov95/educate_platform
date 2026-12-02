export const curriculum = [
  {
    level:'Beginner', goal:'Диагностировать доступность сервиса и автоматизировать повторяемую проверку.',
    modules:[
      ['Основы ИТ и доставка ПО','delivery'],['Архитектура ОС','processes'],['Основы Linux','linux'],
      ['Bash для автоматизации','bash'],['Python для автоматизации','python'],['Компьютерные сети','networks'],
      ['DNS, HTTP(S), TCP/IP и SSH','protocols'],['Git для изменений конфигурации','git']
    ]
  },
  {
    level:'Junior', goal:'Собрать, протестировать и развернуть приложение с базой данных.',
    modules:[
      ['GitHub и GitLab'],['APT, DEB и RPM'],['Сборка и распространение ПО'],['Docker'],
      ['Docker Compose'],['Container Registry'],['Nginx и балансировка'],
      ['PostgreSQL, MySQL и Redis'],['Go для DevOps'],['Jenkins, GitLab CI/CD и GitHub Actions']
    ]
  },
  {
    level:'Junior+', goal:'Воспроизвести развёртывание, наблюдать его состояние и откатить релиз.',
    modules:[
      ['Kubernetes'],['Helm и Kustomize'],['Ansible'],['Terraform и IaC'],['RabbitMQ'],
      ['Nexus и Artifactory'],['Prometheus и Grafana'],['Централизованные логи'],['OpenTelemetry']
    ]
  },
  {
    level:'Middle', goal:'Устранить инцидент, проверить восстановление и обосновать SLO.',
    modules:[
      ['DevSecOps'],['Секреты и Vault'],['Облачная инфраструктура'],['GitOps и Argo CD'],['SRE'],
      ['Резервное копирование'],['Высокая доступность'],['Производственные инциденты'],['Производительность']
    ]
  },
  {
    level:'Advanced', goal:'Поставить ПО в автономном контуре и обосновать архитектурные решения.',
    modules:[
      ['Linux hardening'],['Автономная сборка'],['Изолированные корпоративные сети'],
      ['Технические собеседования'],['Практикум Debian, Ubuntu и Astra Linux']
    ]
  }
];
