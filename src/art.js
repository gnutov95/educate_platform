const base=import.meta.env.BASE_URL+'art/';
export const academyArt = {
  systems:base+'systems.webp',
  containers:base+'containers.webp',
  delivery:base+'delivery.webp',
  data:base+'data.webp',
  python:base+'python.webp',
  shell:base+'shell.webp',
  proxy:base+'proxy.webp',
  incident:base+'incident.webp',
  polaris:base+'polaris.webp'
};

const themes = {
  'rhel-rpm':'delivery', 'dns-mail':'proxy', 'http-edge':'proxy', 'managed-k8s':'containers',
  'container-registry':'containers', 'data-operations':'data', 'service-mesh':'proxy', serverless:'delivery',
  polaris:'polaris', hardening:'systems', 'offline-build':'polaris', 'isolated-networks':'proxy', 'linux-fleet':'shell', 'devops-interview':'incident',
  'helm-kustomize':'containers', ansible:'shell', terraform:'proxy', rabbitmq:'data', 'artifact-repos':'delivery',
  devsecops:'incident', vault:'systems', cloud:'proxy', gitops:'delivery',
  delivery:'delivery', git:'delivery', remotes:'delivery', artifact:'delivery', deb:'delivery', 'ci-release':'delivery',
  docker:'containers', compose:'containers', nginx:'proxy', networks:'proxy', protocols:'proxy',
  backup:'data', monitoring:'data', otel:'proxy', 'incident-ops':'incident', availability:'proxy', sre:'incident', performance:'data', logging:'shell', kubernetes:'containers', python:'python', bash:'shell', processes:'shell', 'go-probe':'data'
};

export function courseArt(id) {
  return academyArt[themes[id] || 'systems'];
}
