const base=import.meta.env.BASE_URL+'art/';
export const academyArt = {
  systems:base+'systems.webp',
  containers:base+'containers.webp',
  delivery:base+'delivery.webp',
  data:base+'data.webp',
  python:base+'python.webp',
  shell:base+'shell.webp',
  proxy:base+'proxy.webp',
  incident:base+'incident.webp'
};

const themes = {
  delivery:'delivery', git:'delivery', remotes:'delivery', artifact:'delivery', deb:'delivery', 'ci-release':'delivery',
  docker:'containers', compose:'containers', nginx:'proxy', networks:'proxy', protocols:'proxy',
  backup:'data', python:'python', bash:'shell', processes:'shell', 'go-probe':'data'
};

export function courseArt(id) {
  return academyArt[themes[id] || 'systems'];
}
