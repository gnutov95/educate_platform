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
      ['GitHub и GitLab','remotes'],['APT, DEB и RPM','deb'],['RHEL и сборка RPM','rhel-rpm'],['Сборка и распространение ПО','artifact'],['Docker','docker'],
      ['Docker Compose','compose'],['Container Registry и OCI','container-registry'],['Nginx и балансировка','nginx'],['HTTP-кеширование и прокси','http-edge'],
      ['PostgreSQL, MySQL и Redis','data-operations'],['Go для DevOps','go-probe'],['Jenkins, GitLab CI/CD и GitHub Actions','ci-release']
    ]
  },
  {
    level:'Junior+', goal:'Воспроизвести развёртывание, наблюдать его состояние и откатить релиз.',
    modules:[
      ['Kubernetes','kubernetes'],['Helm и Kustomize','helm-kustomize'],['Ansible','ansible'],['Terraform и IaC','terraform'],['RabbitMQ','rabbitmq'],
      ['Nexus и Artifactory','artifact-repos'],['Prometheus и Grafana','monitoring'],['Централизованные логи','logging'],['OpenTelemetry','otel'],['Service Mesh и Envoy','service-mesh'],['Эксплуатация DNS и почты','dns-mail']
    ]
  },
  {
    level:'Middle', goal:'Устранить инцидент, проверить восстановление и обосновать SLO.',
    modules:[
      ['DevSecOps','devsecops'],['Секреты и Vault','vault'],['Облачная инфраструктура','cloud'],['Управляемый Kubernetes: EKS, GKE и AKS','managed-k8s'],['Serverless и событийные функции','serverless'],['GitOps и Argo CD','gitops'],['SRE','sre'],
      ['Резервное копирование и восстановление','backup'],['Высокая доступность','availability'],['Производственные инциденты','incident-ops'],['Производительность','performance']
    ]
  },
  {
    level:'Advanced', goal:'Поставить ПО в автономном контуре и обосновать архитектурные решения.',
    modules:[
      ['Linux hardening','hardening'],['Автономная сборка','offline-build'],['Изолированные корпоративные сети','isolated-networks'],
      ['Практикум Debian, Ubuntu и Astra Linux','linux-fleet'],['Технические собеседования','devops-interview']
    ]
  }
];
