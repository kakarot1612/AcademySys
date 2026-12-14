export default {
  id: 'encor-automation',
  exam: 'ENCOR',
  domain: 'Automation',
  title: 'Automation: Python, JSON, YANG, REST API, Ansible/Chef/Puppet & EEM',
  summary: 'Cơ bản Python và JSON, mô hình dữ liệu YANG, REST API (HTTP methods & status codes), API của Catalyst Center/SD-WAN, công cụ Ansible/Chef/Puppet và EEM Applets.',
  order: 13,
  sections: [
    {
      heading: 'Python cơ bản và Định dạng dữ liệu JSON',
      body: `Trong đề thi ENCOR, bạn cần **đọc hiểu được đoạn script Python** gọi REST API (dùng thư viện \`requests\`, \`json\`) và phân biệt cấu trúc dữ liệu.

**Kiểu dữ liệu Python thường gặp trong tự động hóa mạng:**
- **\`str\`** (chuỗi): \`"GigabitEthernet0/0"\`
- **\`int\` / \`float\` / \`bool\`**: \`100\`, \`True\`, \`False\`
- **\`list\`** (danh sách có thứ tự, thay đổi được, ngoặc vuông): \`vlans = [10, 20, 30]\` → truy cập \`vlans[0]\` là \`10\`.
- **\`dict\`** (từ điển key-value, ngoặc nhọn): \`intf = {"name": "Gi0/0", "ip": "10.0.0.1"}\` → truy cập \`intf["ip"]\`.

**JSON (JavaScript Object Notation):**
- Định dạng trao đổi dữ liệu phổ biến nhất cho REST API; cực kỳ gần với \`dict\` và \`list\` của Python.
- Quy tắc cú pháp JSON (hay bẫy trong đề thi):
  - Key và chuỗi **bắt buộc dùng dấu ngoặc kép \`"..."\`** (không dùng nháy đơn \`'...'\`).
  - Giá trị boolean viết thường: \`true\`, \`false\`, giá trị rỗng: \`null\`.
  - **Không** có dấu phẩy thừa (trailing comma) ở phần tử cuối cùng.

\`\`\`python
import requests
import json

url = "https://10.10.10.1/restconf/data/ietf-interfaces:interfaces"
headers = {
    "Accept": "application/yang-data+json",
    "Content-Type": "application/yang-data+json"
}
response = requests.get(url, auth=("admin", "C1sc0123"), headers=headers, verify=False)
data = response.json()  # Chuyển chuỗi JSON thành Python dict
for iface in data["ietf-interfaces:interfaces"]["interface"]:
    print(iface["name"], iface["enabled"])
\`\`\`

> **Lưu ý thi:** Trong Python: \`json.loads(str)\` chuyển **chuỗi JSON → Python dict**; \`json.dumps(dict)\` chuyển **Python dict → chuỗi JSON**. Với thư viện \`requests\`, \`response.json()\` tự làm bước parse JSON.`
    },
    {
      heading: 'Mô hình dữ liệu YANG và REST API (CRUD & HTTP Status Codes)',
      body: `**YANG (Yet Another Next Generation – RFC 6020/7950):**
- Là **ngôn ngữ mô hình hóa dữ liệu (data modeling language)** định nghĩa cấu trúc phân cấp (cây) của dữ liệu cấu hình (**config**) và trạng thái vận hành (**operational/state**) cho NETCONF và RESTCONF.
- Phân loại YANG model:
  - **Native (Vendor-specific)**: riêng của Cisco (\`Cisco-IOS-XE-native\`), đầy đủ tính năng nhất.
  - **Open / Standard**: **IETF** (\`ietf-interfaces\`) và **OpenConfig** (\`openconfig-interfaces\`), hỗ trợ đa hãng.

**REST API (Representational State Transfer):**
- Hoạt động trên HTTP/HTTPS theo kiến trúc **Stateless** (mỗi request độc lập, tự mang đủ thông tin xác thực như Basic Auth, Bearer Token, hoặc API Key trong header).

**Ánh xạ CRUD ↔ HTTP Methods:**
| CRUD | HTTP Method | Hành vi |
|---|---|---|
| **Create** | **\`POST\`** | Tạo tài nguyên mới |
| **Read** | **\`GET\`** | Đọc / truy vấn dữ liệu (không làm thay đổi trạng thái) |
| **Update (Replace)** | **\`PUT\`** | Thay thế toàn bộ tài nguyên (hoặc tạo mới nếu chưa có) |
| **Update (Partial)** | **\`PATCH\`** | Cập nhật một phần thuộc tính của tài nguyên |
| **Delete** | **\`DELETE\`** | Xóa tài nguyên |

**Các mã trạng thái HTTP (HTTP Status Codes) bắt buộc nhớ:**
| Nhóm | Mã tiêu biểu | Ý nghĩa |
|---|---|---|
| **2xx (Success)** | **\`200 OK\`**, **\`201 Created\`**, **\`204 No Content\`** | Thành công (201 khi POST tạo mới; 204 khi DELETE/PUT không trả body) |
| **3xx (Redirect)** | \`301\`, \`302\` | Chuyển hướng URL |
| **4xx (Client Error)** | **\`400 Bad Request\`**, **\`401 Unauthorized\`**, **\`403 Forbidden\`**, **\`404 Not Found\`** | Lỗi từ phía client (401 = thiếu/sai xác thực; 403 = đã xác thực nhưng không đủ quyền; 404 = sai URI) |
| **5xx (Server Error)** | **\`500 Internal Server Error\`**, **\`503 Service Unavailable\`** | Lỗi phía máy chủ |

> **Lưu ý thi:** Phân biệt rõ **401 Unauthorized** (chưa đăng nhập / sai token hoặc mật khẩu) với **403 Forbidden** (đã xác thực nhưng không có quyền truy cập tài nguyên đó).`
    },
    {
      heading: 'API của Cisco Catalyst Center (DNA Center) và Cisco SD-WAN (vManage)',
      body: `Cả hai bộ điều khiển (Controller) đều cung cấp **Northbound REST API** (HTTPS, JSON) cho các ứng dụng ngoài và **Southbound** (NETCONF/CLI/OMP) xuống thiết bị mạng.

**1. Cisco Catalyst Center (DNA Center) REST API:**
- **Bước 1 – Lấy Token**: gửi \`POST /dna/system/api/v1/auth/token\` với Basic Auth → nhận về JSON chứa \`{"Token": "..."}\` (hiệu lực 1 giờ).
- **Bước 2 – Gọi API**: truyền token trong HTTP Header **\`X-Auth-Token: <token>\`** (ví dụ \`GET /dna/intent/api/v1/network-device\`).
- Nhiều tác vụ thay đổi cấu hình (như tạo site, provision) chạy **bất đồng bộ (asynchronous)**: trả về \`202 Accepted\` kèm \`taskId\`, sau đó client gọi \`GET /dna/intent/api/v1/task/{taskId}\` để kiểm tra kết quả.

**2. Cisco SD-WAN (vManage) REST API:**
- **Bước 1 – Xác thực**: gửi \`POST /j_security_check\` với \`j_username\` và \`j_password\` → nhận **Session Cookie (\`JSESSIONID\`)**.
- **Bước 2 – Lấy CSRF Token** (bắt buộc cho các lệnh ghi POST/PUT/DELETE từ bản 19.2+): gọi \`GET /dataservice/client/token\` → truyền vào header **\`X-XSRF-TOKEN\`**.
- **Bước 3 – Gọi API**: dùng endpoint \`/dataservice/...\` (ví dụ \`GET /dataservice/device\`).

> **Lưu ý thi:** Nhớ tên header xác thực đặc trưng: Catalyst Center dùng **\`X-Auth-Token\`** (endpoint \`/dna/system/api/v1/auth/token\`); SD-WAN vManage dùng **Cookie \`JSESSIONID\`** + **\`X-XSRF-TOKEN\`** (endpoint \`/j_security_check\` và \`/dataservice/...\`).`
    },
    {
      heading: 'Công cụ quản trị cấu hình: Ansible, Chef, Puppet và SaltStack',
      body: `**So sánh 3 công cụ cốt lõi trong blueprint ENCOR:**
| Tiêu chí | Ansible | Puppet | Chef |
|---|---|---|---|
| Kiến trúc (Agent) | **Agentless** (không cần cài agent lên thiết bị mạng) | **Agent-based** (cần Puppet Agent; có agentless proxy cho mạng) | **Agent-based** (Chef Client cài trên node) |
| Mô hình hoạt động | **Push** (từ Control Node đẩy xuống) | **Pull** (Agent tự kéo từ Puppet Master) | **Pull** (Client tự kéo từ Chef Server) |
| Giao thức truyền | **SSH** / NETCONF / REST API | HTTPS (TCP 8140) | HTTPS (TCP 443) |
| Ngôn ngữ viết cấu hình | **YAML** (Playbooks) | **Puppet DSL** (Manifests) | **Ruby DSL** (Recipes / Cookbooks) |
| Ngôn ngữ phát triển | Python | Ruby | Ruby |
| Tính Idempotent | Có | Có | Có |

- **Idempotency (Tính lũy đẳng)**: chạy cùng một playbook/script nhiều lần liên tiếp cho ra **cùng một trạng thái đích** mà không tạo ra thay đổi thừa hoặc lỗi.
- Trong **Ansible**:
  - **Inventory** (\`hosts\`): danh sách thiết bị đích và nhóm.
  - **Playbook** (\`.yml\`): chứa các \`plays\` và \`tasks\` gọi đến các **Modules** (vd \`cisco.ios.ios_vlans\`, \`cisco.ios.ios_config\`).
  - **Templates**: dùng **Jinja2** (\`.j2\`) kết hợp biến để sinh file cấu hình tự động.

> **Lưu ý thi:** **Ansible** là công cụ phổ biến nhất cho thiết bị mạng (router/switch) vì nó **Agentless**, dùng **Push over SSH** và viết bằng **YAML** rất dễ đọc. **Puppet** và **Chef** mặc định là **Agent-based, Pull, viết bằng Ruby/DSL**.`
    },
    {
      heading: 'EEM (Embedded Event Manager) Applets trên Cisco IOS',
      body: `**EEM** là cơ chế tự động hóa **ngay trên thiết bị (on-box)** của Cisco IOS/IOS-XE, cho phép phát hiện sự kiện (Event) và tự động thực thi chuỗi hành động (Action) mà không cần máy chủ ngoài.

**Hai loại EEM:**
- **EEM Applet**: cấu hình trực tiếp bằng CLI (phổ biến và ra thi trong ENCOR).
- **EEM Script**: viết bằng **Tcl** (hoặc Python Guest Shell) cho logic phức tạp hơn.

**Các Event Detector phổ biến:**
- **\`event syslog pattern "..."\`**: kích hoạt khi xuất hiện chuỗi syslog khớp mẫu.
- **\`event cli pattern "..." sync yes/no\`**: bắt lệnh người dùng gõ trên CLI (có thể dùng \`skip yes\` để **chặn lệnh nguy hiểm** như \`reload\` hoặc \`shutdown\`).
- **\`event timer cron / watchdog\`**: chạy định kỳ theo lịch.
- **\`event track <n> state down\`**: kích hoạt khi IP SLA / Object Tracking đổi trạng thái.

\`\`\`
! Ví dụ 1: Tự động bật lại interface Gi0/1 nếu bị shutdown và gửi syslog
event manager applet AUTO_NO_SHUT
 event syslog pattern "Interface GigabitEthernet0/1, changed state to administratively down"
 action 1.0 cli command "enable"
 action 2.0 cli command "configure terminal"
 action 3.0 cli command "interface GigabitEthernet0/1"
 action 4.0 cli command "no shutdown"
 action 5.0 syslog msg "EEM da tu dong no shutdown cong Gi0/1!"

! Ví dụ 2: Chặn người dùng gõ lệnh reload trên CLI
event manager applet BLOCK_RELOAD
 event cli pattern "reload" sync no skip yes
 action 1.0 syslog msg "Lenh reload da bi EEM chan!"
\`\`\`

> **Lưu ý thi:** Các dòng \`action\` chạy theo thứ tự **từ điển (lexicographical)** của nhãn (\`1.0\`, \`2.0\`, ... — chú ý \`10.0\` sẽ chạy trước \`2.0\` nếu không viết \`02.0\`!). Với \`event cli\`, tham số **\`skip yes\`** ngăn lệnh gốc được thực thi, còn \`sync yes\` yêu cầu chờ EEM chạy xong mới quyết định chạy lệnh gốc.`
    }
  ],
  keyCommands: [
    { cmd: 'requests.get(url, headers=..., auth=...)', desc: 'Gửi HTTP GET request trong Python để truy vấn REST API' },
    { cmd: 'json.loads() / json.dumps()', desc: 'Chuyển đổi giữa chuỗi JSON và cấu trúc dict/list trong Python' },
    { cmd: 'POST /dna/system/api/v1/auth/token', desc: 'Lấy X-Auth-Token để gọi Northbound REST API trên Catalyst Center' },
    { cmd: 'POST /j_security_check', desc: 'Xác thực lấy session cookie JSESSIONID trên Cisco SD-WAN vManage' },
    { cmd: 'ansible-playbook -i hosts site.yml', desc: 'Chạy Ansible Playbook đẩy cấu hình xuống các thiết bị trong inventory' },
    { cmd: 'event manager applet <name>', desc: 'Tạo một EEM Applet tự động hóa ngay trên thiết bị Cisco IOS' },
    { cmd: 'event syslog pattern "<regex>"', desc: 'Kích hoạt EEM Applet khi có thông báo Syslog khớp mẫu' },
    { cmd: 'event cli pattern "<cmd>" sync no skip yes', desc: 'Bắt và chặn một lệnh CLI cụ thể bằng EEM' },
    { cmd: 'show event manager policy registered', desc: 'Xem danh sách các EEM Applet/Script đang được đăng ký' },
    { cmd: 'debug event manager action cli', desc: 'Gỡ lỗi quá trình thực thi lệnh CLI bên trong EEM Applet' }
  ],
  quiz: [
    { q: 'Trong REST API, mã trạng thái HTTP 401 và 403 lần lượt biểu thị lỗi gì?', options: ['401 = Không tìm thấy URL; 403 = Lỗi máy chủ', '401 = Chưa xác thực / sai thông tin đăng nhập; 403 = Đã xác thực nhưng không đủ quyền', '401 = Tạo thành công; 403 = Đã xóa thành công', '401 = Sai cú pháp JSON; 403 = Hết thời gian chờ'], answer: 1, explain: '401 Unauthorized nghĩa là thiếu hoặc sai thông tin xác thực (token/password). 403 Forbidden nghĩa là đã xác thực hợp lệ nhưng tài khoản không có quyền truy cập.' },
    { q: 'Hai đặc điểm nào mô tả đúng công cụ quản trị cấu hình Ansible? (Chọn 2)', options: ['Agentless (không cần cài agent trên thiết bị mạng)', 'Sử dụng mô hình Push qua SSH và viết Playbook bằng YAML', 'Sử dụng mô hình Pull với Agent cài sẵn trên thiết bị', 'Viết cấu hình bằng ngôn ngữ Ruby DSL'], answer: [0, 1], explain: 'Ansible là công cụ Agentless, hoạt động theo mô hình Push qua SSH/API và dùng định dạng YAML. Puppet và Chef mới dùng Pull + Agent + Ruby/DSL.' },
    { q: 'Khi gọi Northbound REST API của Cisco Catalyst Center (DNA Center), token nhận được từ "/dna/system/api/v1/auth/token" phải được đặt trong HTTP Header nào?', options: ['Authorization-Token', 'X-Auth-Token', 'X-XSRF-TOKEN', 'JSESSIONID'], answer: 1, explain: 'Catalyst Center yêu cầu truyền token xác thực trong header "X-Auth-Token" cho mọi API call tiếp theo.' },
    { q: 'Trong REST API, phương thức HTTP nào được dùng để cập nhật MỘT PHẦN thuộc tính của tài nguyên hiện có mà không cần gửi lại toàn bộ đối tượng?', options: ['GET', 'POST', 'PUT', 'PATCH'], answer: 3, explain: 'PUT thay thế toàn bộ tài nguyên, còn PATCH chỉ cập nhật một phần các trường được chỉ định.' },
    { q: 'Vai trò của YANG trong kiến trúc tự động hóa mạng (NETCONF/RESTCONF) là gì?', options: ['Giao thức truyền tải thay thế SSH', 'Ngôn ngữ mô hình hóa dữ liệu (Data Modeling Language) định nghĩa cấu trúc cấu hình và trạng thái', 'Hệ điều hành mạng thay thế IOS-XE', 'Công cụ chạy Playbook giống Ansible'], answer: 1, explain: 'YANG định nghĩa lược đồ (schema) dạng cây cho dữ liệu config và operational state, được vận chuyển bởi NETCONF hoặc RESTCONF.' },
    { q: 'Cho đoạn JSON hợp lệ sau: {"router": "R1", "vlans": [10, 20, 30]}. Trong Python sau khi parse vào biến "d", biểu thức nào trả về giá trị 20?', options: ['d["vlans"][2]', 'd["vlans"][1]', 'd.vlans[1]', 'd["router"][1]'], answer: 1, explain: 'List trong Python đánh chỉ số từ 0, nên phần tử thứ hai (20) được truy cập bằng d["vlans"][1].' },
    { q: 'Trong cấu hình EEM Applet: "event cli pattern \'write erase\' sync no skip yes". Tham số "skip yes" có tác dụng gì?', options: ['Bỏ qua không chạy các action bên trong EEM Applet', 'Ngăn không cho lệnh "write erase" của người dùng được thực thi', 'Chỉ chạy EEM khi người dùng bỏ qua bước xác nhận', 'Tắt ghi log Syslog cho sự kiện này'], answer: 1, explain: 'Với event cli, "skip yes" chặn lệnh gốc mà người dùng vừa gõ không cho IOS thực thi.' },
    { q: 'Tính chất "Idempotency" (lũy đẳng) của Ansible có ý nghĩa gì?', options: ['Ansible có thể chạy song song trên 1000 thiết bị cùng lúc', 'Chạy cùng một Playbook nhiều lần liên tiếp luôn đưa thiết bị về cùng trạng thái mong muốn mà không gây thay đổi trùng lặp hay lỗi', 'Ansible tự động mã hóa toàn bộ file inventory', 'Ansible tự động phát hiện thiết bị mới cắm vào mạng'], answer: 1, explain: 'Idempotency đảm bảo nếu cấu hình đã ở trạng thái đích thì lần chạy tiếp theo sẽ không thay đổi gì thêm (ok, không phải changed).' },
    { q: 'Chuỗi nào sau đây KHÔNG hợp lệ theo chuẩn cú pháp JSON?', options: ['{"hostname": "SW1", "active": true}', '{"interfaces": ["Gi0/0", "Gi0/1"]}', "{\'hostname\': \'SW1\', \'vlan\': 10}", '{"mtu": 1500, "description": null}'], answer: 2, explain: 'JSON bắt buộc sử dụng dấu ngoặc kép (") cho key và giá trị chuỗi; dấu nháy đơn (\') là sai cú pháp JSON.' },
    { q: 'Trong EEM Applet, nếu bạn đặt tên 3 hành động lần lượt là "action 1.0", "action 2.0" và "action 10.0", thứ tự thực thi của chúng sẽ là gì?', options: ['1.0 → 2.0 → 10.0', '1.0 → 10.0 → 2.0', '10.0 → 2.0 → 1.0', 'Chạy song song đồng thời'], answer: 1, explain: 'EEM sắp xếp nhãn action theo thứ tự từ điển (alphabetical/lexicographical), nên "10.0" đứng trước "2.0". Nên dùng "01.0", "02.0", "10.0".' }
  ]
};
