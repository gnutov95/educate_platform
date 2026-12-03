# Сверка Satl Academy с DevOps Roadmap

Сверка от 3 декабря 2026 года опирается на узлы интерактивной карты и опубликованные курсы Satl Academy. Карта предлагает альтернативные инструменты внутри одной компетенции. Наличие курса по Terraform покрывает основу инфраструктуры как кода, а практическое освоение CloudFormation или Pulumi требует отдельных заданий.

| Направление | До расширения | Добавлено и как проверяется |
|---|---|---|
| Контейнеры и управление артефактами | Docker, Compose, Nexus/Artifactory, сборка и автономная поставка. Внутреннее устройство OCI и проверку образов отдельно не проходили | Container Registry и OCI. Лаборатория проверяет размер и фактические хеши вложенных объектов OCI, включая повреждённый и отсутствующий blob |
| Эксплуатация хранилищ | SQL для диагностики и резервное восстановление. PostgreSQL/MySQL/Redis были заявлены в карте | PostgreSQL, MySQL и Redis. Лаборатория различает блокировку, остановленную или отстающую реплику и рост eviction на локальных снимках |
| Service Mesh | Kubernetes, Nginx, OpenTelemetry, GitOps. Не хватало политики маршрутов между сервисами, mTLS и поведения повторов | Service Mesh и Envoy. Лаборатория оценивает canary по выборке, ошибкам и p95. Istio, Envoy и Linkerd разобраны на уровне ролей и выбора |
| Serverless | Облако, RabbitMQ, CI/CD. Не было отдельного курса по FaaS и контрактам событийных интеграций | Serverless и событийные функции. Лаборатория проверяет частичные отказы батчей, повторную доставку и дедупликацию |
| Остальные основные ветви | Bash/Python/Go, Linux, сети, Git, CI/CD, Ansible, Terraform, Kubernetes, логирование, метрики, трассировка, секреты, SRE | Базовые компетенции представлены в каталоге. Освоение отдельных технологий проверяется по конкретным заданиям курса |

## Оставшиеся пробелы

- Системное администрирование за пределами Debian-семейства. Не хватает операционного практикума RHEL/RPM и отдельных маршрутов по SUSE, Windows/PowerShell и BSD.
- Эксплуатация DNS и почты. Есть диагностика DNS/HTTP/SSH, остаются боевые сценарии управления зонами и почтовой аутентификации SPF, DKIM и DMARC.
- Сетевые компоненты. Nginx покрывает обратное проксирование и балансировку. Нужен отдельный практикум по кешированию, forward proxy и HTTP edge.
- Провайдеры и альтернативы. Общий модуль по облаку не даёт практики EKS/GKE/AKS, ECS/Fargate, CloudFormation, Pulumi или AWS CDK. Есть базовые GitOps и конфигурационное управление. Flux, Puppet, Chef и Salt требуют отдельных рабочих примеров.
- Живые стенды. Новые лаборатории работают локально с Python 3. Ученики проверяют артефакты и логику по входным данным. Кластер с Istio, облачная Lambda и живые PostgreSQL/MySQL/Redis в эти стенды пока не входят.

Источники — [DevOps Roadmap](https://roadmap.sh/devops), [сверка учебных блоков](coverage.md), [официальная спецификация OCI](https://specs.opencontainers.org/image-spec/), [Istio Traffic Management](https://istio.io/latest/docs/concepts/traffic-management/) и [AWS Lambda с SQS](https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html).

Дополнительная документация по кейсам — [диагностика реплик MySQL](https://dev.mysql.com/doc/refman/8.4/en/show-replica-status.html), [политики вытеснения Redis](https://redis.io/docs/latest/develop/reference/eviction/), [спецификация OCI Distribution](https://specs.opencontainers.org/distribution-spec/), [архитектура Envoy](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/arch_overview).

## Второй выпуск

Добавлены четыре курса для RHEL/RPM, DNS/MX/SPF/DKIM/DMARC, HTTP-кеширования и EKS/GKE/AKS. Расширенные стенды и границы их проверок приведены в [руководстве эксплуатации](live-operations.md). Остаются провайдерские интеграции на фактических EKS/GKE/AKS и практикум по эксплуатации почты с SMTP-доставкой и проверкой криптографической подписи.
