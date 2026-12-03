export const networksLessons=[
  {title:'Суммаризация маршрутов без лишних адресов',sections:[
    ['Размер и граница блока','Смежные подсети объединяются только если имеют совместимую длину префикса и выровнены относительно общей границы. Две последовательные /25 в одной /24 дают /24. Две /25 по разные стороны границы /24 не дают тот же результат. Проверяй начало блока и число адресов.'],
    ['Дыра остаётся дырой','Агрегат сокращает таблицу, но захватывать непрописанную подсеть опасно. Если промежуточное пространство относится к другому маршруту или ещё не используется, более крупный префикс может изменить поведение. В учебной задаче агрегат обязан покрывать ровно исходные сети.'],
    ['Проверяй и семантику','Маршруты можно суммаризировать вместе, когда подходят одинаковые назначение и политика. Совпадение адресного множества не сохраняет поведение при разных следующих переходах. Сверь префиксы до и после и проверь несколько адресов, в том числе у границ.']
  ],example:'from ipaddress import ip_network, collapse_addresses\nprint(list(collapse_addresses(map(ip_network, ["192.0.2.0/26", "192.0.2.64/26"]))))'},
  {title:'Два стека и проверка следующего перехода',sections:[
    ['IPv4 и IPv6 независимы','Два адреса разных семейств нельзя сравнивать как последовательности байтов без контекста. Разделяй семейства при поиске совпадающих маршрутов. В IPv6 обычная подсеть не имеет IPv4-подобного broadcast, поэтому не переноси формулу доступных адресов из IPv4 автоматически.'],
    ['Интерфейс и сеть','Запись интерфейса содержит адрес узла и длину сети. ip_interface сохраняет оба, ip_network в строгом режиме принимает префикс сети и отклоняет установленные биты хоста. Это различие полезно при проверке конфигурации интерфейса и подготовке таблицы маршрутизации.'],
    ['Простой случай шлюза','Для обычной прямо подключённой IPv4-подсети шлюз обычно должен быть достижим через неё. В упражнении адрес шлюза должен принадлежать сети и отличаться от адреса интерфейса, идентификатора сети и broadcast. Реальные туннели и point-to-point имеют другие правила.']
  ],example:'from ipaddress import ip_interface\ninterface = ip_interface("192.0.2.25/25")\nprint(interface.ip, interface.network)'},
  {title:'Локальная диагностика TCP и границы выводов',sections:[
    ['Маршрут не равен слушателю','Таблица маршрутов описывает выбранный следующий переход. TCP-соединение дополнительно требует слушателя по адресу и порту, прохождения сети и фильтрации. Проверка в loopback исключает внешнюю сеть и позволяет увидеть разницу между назначенным портом и состоянием listen.'],
    ['Таймаут и результат','Используй явный короткий таймаут. Отказ соединения и таймаут — наблюдения, которые требуют разных проверок. При одном и том же порте можно получить отказ до начала прослушивания и успешное соединение после. Это проверка транспорта, а не корректности HTTP или готовности базы данных.'],
    ['Фиксируй адрес и момент','Сервис, слушающий на 127.0.0.1, не открывается с другого хоста. IPv6 loopback и IPv4 loopback также различаются. При сравнении двух измерений запиши адрес, порт, время и среду выполнения. Это помогает не спутать состояние контейнера со слушателем на хосте.']
  ],example:'import socket\nwith socket.create_connection(("127.0.0.1", 8080), timeout=1):\n    print("TCP установлен")'}
];

export const networksDrills=[
  {id:'normalize-cidr',title:'Нормализуй записи интерфейсов',task:'На stdin приходит JSON-массив записей IPv4 адрес/префикс. Выведи список канонических сетей в исходном порядке. Оставь /32 адресом одного узла.',hints:['ip_network с strict=False обнуляет биты хоста.'],solution:`import ipaddress as ip, json, sys
print(json.dumps([str(ip.ip_network(value, strict=False)) for value in json.load(sys.stdin)]))`},
  {id:'split-cidr',title:'Раздели сеть между стендами',task:'Прочитай JSON с network и prefix. Раздели сеть целиком на подсети указанной длины и выведи их по возрастанию адреса.',hints:['ip_network(...).subnets(new_prefix=...) возвращает блоки по порядку.'],solution:`import ipaddress as ip, json, sys
data = json.load(sys.stdin)
print(json.dumps([str(net) for net in ip.ip_network(data["network"]).subnets(new_prefix=data["prefix"])]))`},
  {id:'detect-overlap',title:'Найди пересечения в адресном плане',task:'На stdin список IPv4-сетей. Верни JSON-массив пар индексов [i,j] с i<j для всех пересечений, в лексикографическом порядке. Соприкасающиеся границы пересечением не считаются.',hints:['Используй overlaps и комбинации индексов.'],solution:`import ipaddress as ip, json, sys
from itertools import combinations

networks = [ip.ip_network(raw) for raw in json.load(sys.stdin)]
pairs = [(i, j) for i, j in combinations(range(len(networks)), 2) if networks[i].overlaps(networks[j])]
print(json.dumps(pairs))`},
  {id:'select-route',title:'Выбери маршрут по самому длинному префиксу',task:'В объекте JSON есть ip и routes, каждый маршрут содержит cidr и via. Выведи via маршрута с наиболее длинным подходящим префиксом. При отсутствии маршрута выведи null; при равенстве выбери первый.',hints:['Отфильтруй маршруты, содержащие адрес, и сравни prefixlen.'],solution:`import ipaddress as ip, json, sys
data = json.load(sys.stdin)
target = ip.ip_address(data["ip"])
valid = [(ip.ip_network(row["cidr"]), row["via"]) for row in data["routes"]]
chosen = max((entry for entry in valid if target in entry[0]), key=lambda entry: entry[0].prefixlen, default=None)
print(json.dumps(chosen[1] if chosen else None))`},
  {id:'summarize-routes',title:'Сожми префиксы без расширения охвата',task:'На входе список IPv4-сетей с одинаковым следующим переходом. Выведи минимальный список префиксов, покрывающих ровно исходные адреса, в порядке адреса.',hints:['ipaddress.collapse_addresses умеет объединять только совместимые блоки.'],solution:`import ipaddress as ip, json, sys
print(json.dumps([str(net) for net in ip.collapse_addresses(map(ip.ip_network, json.load(sys.stdin)))]))`},
  {id:'dual-stack',title:'Проверь принадлежность в IPv4 и IPv6',task:'Прочитай JSON с networks и addresses. Для каждого адреса верни true, если он входит хотя бы в одну сеть своего семейства, иначе false. Порядок адресов сохрани.',hints:['Сравни version до проверки принадлежности.'],solution:`import ipaddress as ip, json, sys
data = json.load(sys.stdin)
networks = list(map(ip.ip_network, data["networks"]))
addresses = map(ip.ip_address, data["addresses"])
print(json.dumps([any(addr.version == net.version and addr in net for net in networks) for addr in addresses]))`},
  {id:'check-gateway',title:'Отлови неверный адрес шлюза',task:'Прочитай JSON с interface и gateway для обычной IPv4-подсети. Выведи true для свободного адреса узла той же сети; отклони свой адрес, адрес сети, broadcast и адрес за пределами блока.',hints:['ip_interface даёт .ip и .network.'],solution:`import ipaddress as ip, json, sys
data = json.load(sys.stdin)
iface = ip.ip_interface(data["interface"])
gateway = ip.ip_address(data["gateway"])
print(json.dumps(gateway in iface.network and gateway not in (iface.ip, iface.network.network_address, iface.network.broadcast_address)))`},
  {id:'compare-plans',title:'Составь план переноса подсетей',task:'На входе old и new — объекты «сервис → подсеть». Выведи JSON с отсортированными списками added, removed и moved. Не включай сервисы без изменений.',hints:['Разности множеств дают добавленные и удалённые ключи; пересечение — кандидатов на перенос.'],solution:`import json, sys
data = json.load(sys.stdin)
old, new = data["old"], data["new"]
print(json.dumps({"added":sorted(new.keys() - old.keys()),
                  "removed":sorted(old.keys() - new.keys()),
                  "moved":sorted(name for name in old.keys() & new.keys() if old[name] != new[name])}))`},
  {id:'loopback-tcp',title:'Отличи выделенный порт от слушателя',task:'Программа принимает порт первым аргументом. Подключись к 127.0.0.1 с таймаутом не больше секунды и выведи JSON true при успехе, false при отказе или таймауте. Проверка использует случайный локальный порт.',hints:['socket.create_connection создаёт реальное TCP-соединение. Обработай OSError.'],solution:`import json, socket, sys
try:
    with socket.create_connection(("127.0.0.1", int(sys.argv[1])), timeout=1):
        connected = True
except OSError:
    connected = False
print(json.dumps(connected))`}
];
