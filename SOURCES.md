# 如何核對議案與預算卡

[回到專案說明](README.md) · [更新與還原](#health) · [近期焦點](#focus) · [議案看板](#agenda) · [逐案對照](#bills) · [人物與評鑑](#people) · [排審](#schedule) · [重算](#replay)

本頁記錄國會進行式與[原受審版本 5849331](https://github.com/kcchien/ly-budget-board/tree/5849331739ce1ffdee88f644c996256ab1862d22)，日期為 2026 年 12 月 19 日，民國年度加 1911 即西元年。以下列出本次找到的查證依據。原始程式沒有逐欄保留採編紀錄，無法據此回推每句話當初出自哪一份文件。連結會更新，重查時請一併記錄查詢時間。

最短的查法是先找卡片年度與名稱，再看表格最右欄。想知道「當初送了什麼」才開中間的送審檔。想知道「實際花了多少」要另查機關執行報告或決算，本表無法回答。

<a id="focus"></a>

## 首頁焦點怎麼選

[事件選題程式](scripts/focus.mjs)檢查第 11 屆所有類別。依台北日期，納入當天和前六天的進度紀錄、明天起六天的預排，或七天內核對過的院會決議。案號的日期不一定是表決日。沒有近期案號或核對紀錄的純新聞不入榜。所有候選都計分，依總分、審議進度分、日期分由高至低，同分依事件代號排序。首頁最多五題，選題說明列前二十題。這是閱讀順序，不能用來推論民意、實際影響或立委表現。

法律案能擷取單一法名時，將同法的修正、增訂與刪除版本排在一起。「預(決) 算決議案、定期報告」是機關照預算決議交來的書面報告，一週可達三百件，同一年度總預算合成一題，其餘特別預算與定期報表再合成一題。其他案按類別及去空白、統一全半形後的案名分組，委員會的「報告審查某機關函送……」與原送審案同組。人工核對的案號獨立列出。合看不代表正式併案，仍可能漏合、誤合。取組內最近一筆已到日期的紀錄，否則取最近預排。同日取最小案號。事件代號由組內最小案號產生，成員跨週改變時推薦可能無法延續。舊連結可以回到原案。

| 項目 | 如何計分 |
| --- | --- |
| 日期 20 | 當天 20 分，往前一天減 3 分。只有預排給 8 分。 |
| 審議進度 30 | 核對過的通過決議或進度開頭列三讀、照案通過、視同審議通過給 30 分。審查完畢或協商 18 分，交付審查或二讀 12 分，其餘含預排 5 分。預排不用未來結果計分。預算決議的書面報告與定期報告不論狀態都給 5 分。 |
| 生活用語 15 | 題名配到程式公開詞表任一詞給 15 分。這是粗略分類，機關名稱也可能誤配。 |
| 新聞報導 25 | 標題配對，每個來源 6 分，上限 18 分。至少兩家、近兩天篇數超過前五天合計再加 7 分。按原文網址去重，同一消息仍可能被多家報導。 |
| 讀者推薦 10 | 七天內每滿 10 次主動推薦給 1 分，最多 10 分。搜尋詞和私人關注不參與排名。 |

[12 月 18 日院會公報初稿](https://ppg.ly.gov.tw/ppg/publications/official-gazettes-draft/11/06/46/04/details)的四件一般提案另有[編輯摘要](public/decisions.js)，逐筆比對案號、類別、會期、案名用詞和日期，同日及同次院會 12 月 22 日的排案或逕付二讀紀錄，優先採用核對過的決議。看板依該結果分欄，保留原議程日期及進度文字，其他日期或後續狀態不套用。首頁同組多案另列其中有多少案號符合該進度。公報沒有逐人金額的部分參考中央社的[普發現金報導](https://www.cna.com.tw/news/aipl/202612180247.aspx)，另參考[水庫光電修正內容](https://www.cna.com.tw/news/aipl/202612180229.aspx)和[調查委員會提案進度](https://www.cna.com.tw/news/aipl/202612180217.aspx)。補充連結本身不計新聞分。摘要、題名、配對詞和權重都會影響排序。其他提案的文字不能證實已通過。

[生活分類](scripts/brief.mjs)保留八大類及中央總預算。舊介面的 `topics` 仍按三類議案和關鍵字整理，供搜尋及分類導覽。首頁只使用 `focus.events`。「最近進展」另從法律案、中央政府總預算案、條約案取近七天紀錄，每題只列一筆。

- [議程](scripts/calendar.mjs)合併[立法院資料集 42](https://data.ly.gov.tw/getds.action?id=42)與 [LYAPI 會議](https://v2.ly.govapi.tw/meets?屆=11&會期=6&limit=1000)，以立法院議事暨公報資訊網逐場核對常設委員會。這些管道都源自立法院，不能當成獨立證詞。跨日共用議程不能證明某案在哪天討論，請對照[最新公告](https://www.ly.gov.tw/Pages/MeetingList.aspx?nodeid=135)和會後紀錄。
- [新聞收錄原則](scripts/news.mjs)適用於自動更新、手動引用與教學案例。只收錄可追溯原始出處的報導，具有中國官方或中資背景，或高度依賴中國市場或中國補貼的媒體，不予收錄。來源有疑義時暫不收錄。新聞供讀者比較說法，議案進度以立法院紀錄為準。
- 新聞摘要只列原題、來源、日期與原文連結。公視用更新時間，其他用發布時間。新版排程在雲端保留七天內至多 3,000 筆標題、來源、日期與網址，當次讀不到標題的來源沿用先前讀到的。部署試算只取當次讀到的標題，沒有七天累積資料。各家提供的篇數與範圍不同，無法涵蓋整週所有報導。關鍵字配對可能漏列或誤配，新聞不能證實議案進度。
- [排程](worker/cron.js)每三小時、跨日及每日 05:48 主動更新。失敗時可能沿用快取或[部署備份](scripts/build-agenda.mjs)。備份沒有讀者推薦分數。用首頁的整理日、議案擷取日與來源家數判讀。可直接查看 [正式站整理結果](https://ly-budget-board.pages.dev/api/brief) 的逐題分數、關鍵字、新聞與會議。
- [推薦](functions/api/interest.js)按議題及台北日期存總次數，每日每題上限 100 次，八天到期。瀏覽器限制一天一次，換裝置或清除資料可重複。儲存服務同時寫入可能少算，數字僅供參考。AI 協助設計關鍵字和程式，執行時按固定規則計算，不以模型評斷新聞真偽或政治立場。

<a id="agenda"></a>

## 第 11 屆議案怎麼追

[議案看板](https://ly-budget-board.pages.dev/#agenda)把一個案號當成一張卡。資料來自民間維護的 [LYAPI](https://v2.ly.govapi.tw/)，與[立法院原始議案](https://ppg.ly.gov.tw/ppg/)可能有時間差。每張卡可以查原文，點開時會向 LYAPI 查該案與對應會議。查詢網址含案號，沒有帶入本站關注識別碼。

- **數什麼**　[收集程式](scripts/agenda.mjs)先查[第 11 屆類別和狀態分布](https://v2.ly.govapi.tw/bills?%E5%B1%86=11&limit=1&agg=%E8%AD%B0%E6%A1%88%E9%A1%9E%E5%88%A5%2C%E8%AD%B0%E6%A1%88%E7%8B%80%E6%85%8B)，分批取回，逐批比筆數、全屆比總數、案號不得重複。含併案報告、分案及沒有會期欄位的紀錄。不同版本可以各有案號，不能解讀成政策件數、已通過件數或全部立院活動。會期依來源欄位，流程可能跨會期。
- **誰負責**　「提出」依提案單位或來文者。「交審」讀取排入院會所列的交付委員會，可能聯席審查。分工欄保留交付紀錄，沒有交付文字時可列進度日期對應的委員會。第 6 會期的「交付審查」案依議程點名的委員會比對同會期召委名單。召委輪值，兩位都列出，沒有證據就不指定哪一位負責某一案。協商由黨團代表參與，法律案由院會議決。提案、連署、主持、排審及議決是不同角色，不能推定一人決定結果。見[立法院職權介紹](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=161&pid=10)及下方[議事程序](#civics)。
- **時地與文件**　例如[教師待遇條例](https://ppg.ly.gov.tw/ppg/bills/202110259680000/details)最後進度日期對到流程的會議代碼，再比會議日期，才列場地。同日同代碼有不同場地就不在卡面判定。[詳情](public/flow.js)另查最多 5 個相關會次，核對案號、代碼和日期再補地點與當天公報主席。多日議程無法定位個別表決時間。狀態是三讀時，日期、單位與場地改取流程中三讀那一步。一次院會開好幾天時，來源把每一天都列在同一步，已有結果的議案取最後一個還有可能的日子：不晚於 LYAPI 抓到紀錄的時候，三讀也不晚於咨請總統公布。這只排除不可能的日期，不代表當天表決。原始文件、連署人及相關案號有資料才列。
- **進度**　[分組與計時](public/agenda.js)按來源狀態分為排案與程序、審查與協商、審查或議決結果、查照與其他。每類有不同程序。「審查完畢」可能還有另一個報告案，不能當成已三讀。查照、函復與撤案也不能當成通過。新狀態先列其他，保留原文。
- **缺類別怎麼處理**　只有分類筆數與全屆總數不符時，才另外查狀態分布，核對各狀態及全屆合計。將有差額的狀態合成一次多值查詢，額外明細合計最多 10,000 列、最多 10 個狀態；逐狀態核對總數與完整案號集合，每筆案號須為 15 位字串，屆別、狀態、既有類別必須相符。額外最多兩次請求，含重試最多四次；原路徑約 43 次時，加一次通知為 46 次，兩次都重試則 48 次，在 50 次預算內分別剩四次或兩次，既有來源重試、重新導向及會議數波動仍會消耗餘額。只有新出現的唯一案號且類別明確為 null，才併入原有 10 筆隔離上限並在健康頁揭示，不猜類別。聚合與明細對帳證據保留在議案公開資料的 `reconciliation` 欄位。總數不符、來源失敗或超限仍保留舊版。這是同一 LYAPI 的不同查詢交叉核對，不是獨立來源背書。
- **距紀錄幾天**　僅前兩組有日期、未來日期以外且未另核對公務總預算的案號，用台北擷取日減進度日期，多日院會的取法同上。未來日期標預排。比較值取全屆同類別同狀態、符合上述條件的天數中位數，至少兩筆，偶數取中間兩筆平均。90 天只供篩選。這個數字無法證明過程中沒有工作，也不能推斷個人責任。
- **何時算逾期**　保留來源明列「審查完畢(逾審查期限)」的歷史紀錄。另依[預算法第 51 條及立法院預算中心說明](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=56672&pid=263957)比對下列三個年度公務總預算的議決期限，三讀日或編輯查核日減期限日，未套用到同號其他預算。兩類紀錄都列入逾期篩選，並非目前仍有這麼多未完成案件。[釋字第 391 號理由書](https://cons.judicial.gov.tw/download/download.aspx?id=350257#page=2)說明一般法律案沒有統一三讀期限。其他個別法定期間可能涉及送達日、休會及展延，沒有核實就不推算。

**兩邊都查得到，說法也相同嗎？** 2026-12-19 將下方立法院資料集 20 的第 1 至 6 會期共 8,033 列，按案號保留較新會期、同會期第一筆，得到 7,780 個案號。當晚 LYAPI 收錄 25,812 個案號，其中包含上述所有案號。逐字比對有 7,547 筆相同。另 223 筆在資料集 20 為「審查完畢」，LYAPI 多標「(三讀)」。剩下 10 筆包括 7 筆「審查完畢」對「交付審查」、2 筆對「三讀」及 1 筆排入院會用詞差異。[程式](public/agenda.js)的 `statusCheck` 列出這 10 個案號的查核結果。兩個來源更新時間與分案口徑可能不同，查核並非即時，差異不代表任何一方出錯。

執行 `node scripts/build-agenda.mjs` 產生部署備份。Beta 部署讀取正式站 12 小時內的公開議案和焦點，核對兩份資料的版本與摘要後保留原擷取日，另核對委員會預報。[議案資料介面](functions/api/agenda.js)讀取最近的發布版本，核對失敗時沿用前次快取或部署備份。資料日期代表本站擷取日，不能保證上游已登錄全部變動。預算專區的人工查核日另列。

<a id="bills"></a>

## 13 張卡片與 10 個議案編號

[卡片原始資料](public/data.js)的 `slug` 用來辨認卡片，`billNo` 用來比對立法院資料。[畫面程式](public/app.js)按人工編寫的 `stage` 分組。表中「提案狀態」取自資料集 20 的 `billStatus`，案號連到該列的 `pdfUrl`，僅作為送審檔索引，未逐頁核完所有附件。若下載受限，可在[議事暨公報資訊網](https://ppg.ly.gov.tw/)用案名、屆期與會次查找。

**粗體「已公布」**表示找到比原看板「三讀通過」更後面的證據，現已更新分組。其他列只核對最右欄明列的事項。即使同一函文送來，公務預算、附屬單位與特別預算也可能分開議決。

| 卡片 | 送審檔 | 提案狀態 | 可另外查到的事 |
| --- | --- | --- | --- |
| 116年度中央政府總預算案 | [301110233820000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/02/LCEWA01_110602_00039.pdf) | 交付審查 | 2026-12-18 [先予動支決議](https://www.cna.com.tw/news/aipl/202612180247.aspx)只處理特定項目，不能當成整案三讀。 |
| 116年度附屬單位預算（國營事業與基金） | [301110233820000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/02/LCEWA01_110602_00039.pdf) | 交付審查 | 另查[營業部分](https://ppg.ly.gov.tw/ppg/bills/301110233820001/details)與[非營業部分](https://ppg.ly.gov.tw/ppg/bills/301110233820002/details)。 |
| 115年度中央政府總預算案（公務部分） | [301110158310000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/04/02/LCEWA01_110402_00035.pdf) | 審查完畢 | [2026-08-14 議事錄](https://ppg.ly.gov.tw/ppg/SittingYuanInfo/download/agendarec1/02/pdf/11/05/22LCEWC03_110522.pdf#page=25)。2026-09-18 公布，於[總統令索引](https://www.president.gov.tw/Page/78?DeteailNo=68)查華總一經字第11500092741號，索引會換頁。 |
| 115年度附屬單位預算（國營事業與基金） | [301110158310000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/04/02/LCEWA01_110402_00035.pdf) | 審查完畢 | [2026-12-18 三讀報導](https://www.cna.com.tw/news/aipl/202612180265.aspx)。公務預算的公布令不能套用於此。 |
| 115年度中央政府總預算追加預算案 | [301110233830000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/02/LCEWA01_110602_00040.pdf) | 審查完畢 | [三讀金額 6,076 億元](https://www.cna.com.tw/news/aipl/202611200186.aspx)。**已公布** [2026-11-27](https://www.president.gov.tw/Page/294/50460)。 |
| 114年度中央政府總預算案 | [301110065670000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/02/01/LCEWA01_110201_00039.pdf) | 中央政府總預算流程 | [2025-03-21 公布](https://www.president.gov.tw/Page/294/49802)。 |
| 114年度中央政府總預算追加預算案 | [301110155750000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/03/26/LCEWA01_110326_00028.pdf) | 審查完畢 | [2025-09-17 公布](https://www.president.gov.tw/Page/294/49992)。 |
| 113年度中央政府總預算追加預算案 | [301110043590000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/01/13/LCEWA01_110113_00115.pdf) | 審查完畢 | [原編報導](https://www.cna.com.tw/news/aipl/202411270243.aspx)、[委員會審查報告案](https://ppg.ly.gov.tw/ppg/bills/303110081830000/details)。本次未確認院會最終處理結果。 |
| 因應國際情勢強化經濟社會及民生國安韌性特別預算案 | [301110160280000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/04/01/LCEWA01_110401_00004.pdf) | 三讀 | [2025-10-23 公布](https://www.president.gov.tw/Page/294/50035)。 |
| 中央政府前瞻基礎建設計畫第5期特別預算案 | [301110065670000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/02/01/LCEWA01_110201_00039.pdf) | 中央政府總預算流程 | [另有分案](https://ppg.ly.gov.tw/ppg/bills/301110065670003/details)。**已公布** [2025-07-02](https://www.president.gov.tw/Page/294/49927)。 |
| 丹娜絲颱風及七二八豪雨災後復原重建特別預算案 | [301110156750000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/03/26/LCEWA01_110326_00485.pdf) | 三讀 | **已公布** [2025-09-12](https://www.president.gov.tw/Page/294/49986)。 |
| 中央政府花蓮馬太鞍溪堰塞湖災後重建特別預算案 | [301110173820000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/04/09/LCEWA01_110409_00198.pdf) | 審查完畢 | **已公布** [2025-12-19](https://www.president.gov.tw/Page/294/50095)。 |
| 115年度保衛國家安全及強化不對稱戰力計畫採購特別預算案 | [301110216360000](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/05/10/LCEWA01_110510_00202.pdf) | 審查完畢 | **已公布** [2026-06-01](https://www.president.gov.tw/Page/294/50270)。 |

## 生活題要查哪一段

[題目與分享摘要](public/learn.js)由人工撰寫，查閱時請先比對年度。首頁搜尋比對生活題與立法院入門課詞表、預算卡、委員會、立委姓名、國防爭議和公督盟評鑑，範圍不含站外文件。首頁與議案看板都認得常用的機關和法律簡稱，例如查「衛福部」時也查「衛生福利部」，畫面會寫出另外查了哪些全名。對照表是[議案看板程式](public/agenda.js)的 `fullNames`，沒列到的簡稱只比對原字。

| 題目 | 原件與判讀 |
| --- | --- |
| 租金補貼 | 對照國土署 [115 年](https://www.nlma.gov.tw/ch/legislation/law%26regunu/7243)與 [116 年](https://www.nlma.gov.tw/ch/legislation/regsearch/7312)公告的受理期間，兩年均為當年 1 月 1 日上午 9 時至 12 月 31 日下午 5 時。受理不保證核准。 |
| 夜班獎勵 | [115 年計畫第 2 頁](https://www.nhi.gov.tw/ch/dl-96677-0035b341aac34713abf2b149d1649f6f-1.pdf#page=2)及[健保署簡報第 97 頁](https://www.nhi.gov.tw/ch/dl-102256-1831a464ffe44ff38be19a61f2bdd9d0-1.pdf#page=97)。符合計畫條件者小夜每班 400 元、大夜 600 元。這份計畫至 115 年底，不能推論次年政策或個別醫院發薪日。 |
| 校舍補強 | 人物、日期、附件與金額是教具。兩案各提刪 2 億，併案結果只減 1 億，原編 10 億變 9 億。部分解凍後仍凍結 1.5 億，核定總額仍為 9 億。 |
| 交報告就能解凍嗎 | 第 11 屆第 5 會期第 22 次[院會](https://ppg.ly.gov.tw/ppg/sittings/meetingLink?id=11-05-22%3B115/08/14%3B%E9%99%A2%E6%9C%83)，開啟[議事錄第 25 頁](https://ppg.ly.gov.tw/ppg/SittingYuanInfo/download/agendarec1/02/pdf/11/05/22LCEWC03_110522.pdf#page=25)通案第 5 點。先讀通則，再查個別決議是否要求取得同意。不能把本次通案套用到所有年度。 |

## 116 年度的錢怎麼算

### 無人機議題試辦

[無人機議題頁](https://ly-budget-board.pages.dev/#topic/drone)於 2026-12-21 人工核對一筆 116 年度中央政府總預算案公務單位預算（公開部分），不是全國無人機預算清單或總額。從國防部當年度預算書確認機關、科目及採購說明，再對照立法院當年度審查分配表；可能漏列其他機關、科目與未公開內容。沒有用舊年度計畫、追加或特別預算、新聞、關鍵字命中及委員會職掌替代對應依據。

| 核對事項 | 官方原件與頁碼 |
| --- | --- |
| 國防部主管，預算書機關為國防部資通電軍指揮部 | [116 年度國防部所屬單位預算案下載入口](https://www.mnd.gov.tw/Publication/71877)。[PDF 第 530 頁，印刷 494 頁](https://www.mnd.gov.tw/File/59015#page=530)：「120100 教育訓練業務」71,775 千元、「120116 訓練綜合作業」31,036 千元，承辦作情處；其下「2000 業務費」29,136 千元。 |
| 採購項目與原編金額 | [同書 PDF 第 531 頁，印刷 495 頁](https://www.mnd.gov.tw/File/59015#page=531)續列「2048 軍事裝備及設施」15,858 千元。說明三載「辦理『訓練型無人機採購』等所需軍事裝備及設施」，四、其他（二）另明列該採購案計需 15,858 千元，納入 116 年度執行。採購名稱是科目說明項目，不能另當獨立科目；1,585.8 萬元為同額換算，上層金額不可相加。 |
| 審查分工 | [審查分配表案 301110242330000](https://ppg.ly.gov.tw/ppg/bills/301110242330000/details)，[PDF 第 3 頁，報 3](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00255.pdf#page=3)在外交及國防委員會的「審查機關別及款項別」列「國防部、國防部所屬（含國家安全局）」。依機關層級對應資通電軍公務單位預算，不取旁欄非營業基金。 |
| 可確認的階段及缺口 | [當年度分案 301110233820200](https://ppg.ly.gov.tw/ppg/bills/301110233820200/details)明載交外交及國防委員會並列審查紀錄。[11 月 4 日議程](https://ppg.ly.gov.tw/ppg/sittings/2026103039/details?meetingDate=115%2F11%2F04)明列國防部主管收支，僅詢答。本項初審、協商及三讀決議與金額待查，不能由整案狀態推定照列或為零。分案也涵蓋其他機關，例如 12 月 21 日在審僑委會，不把分案最新日期當成本項進度。 |

兩份 PDF 的上述頁面已目視，預算書 SHA-256：`dcfb0179784fe1db6a465dd32c4a5e3b08ec0b0fe68f7ac122c297eff02ba68d`；分配表：`4bc884923e3b9839c622a144d3e911a5887a03dc83e87ab1e873a1c5b5d0f28a`。PDF 頁次與印刷頁碼不同，跳頁失效請手動輸入 PDF 頁次；下載受限可先開官方入口。人工核對日期不隨即時議案更新，後續須以相同機關、科目的審查報告、協商及院會決議補齊。

### 總額與分類

以主計總處[歲入歲出簡明比較分析表第 1 頁](https://ws.dgbas.gov.tw/001/Upload/461/relfile/11333/236582/b歲入歲出簡明比較分析表.pdf#page=1)「本年度預算數」核對[圖表常數](public/app.js)。看的是原編預算。原表單位為千元，除以 100,000 後四捨五入至整億元。歲入、歲出各 3,926,598,346 千元，換算各 39,266 億元。可再查[歲入來源別](https://ws.dgbas.gov.tw/001/Upload/461/relfile/11333/236582/b歲入來源別預算總表.pdf)與[歲出政事別](https://ws.dgbas.gov.tw/001/Upload/461/relfile/11333/236582/b歲出政事別預算總表.pdf)。

| 看板分類 | 原表金額（千元）或計算式 | 看板（億元） |
| --- | ---: | ---: |
| 稅課收入 | 3,522,027,965 | 35,220 |
| 營業盈餘及事業收入 | 277,062,675 | 2,771 |
| 規費罰賠其他 | 規費及罰款 85,322,718 ＋ 其他 12,673,612 | 980 |
| 財產收入 | 29,511,376 | 295 |
| 社會福利 | 1,188,909,213 | 11,889 |
| 經濟發展 | 759,138,763 | 7,591 |
| 國防 | 683,609,797 | 6,836 |
| 教育科學文化 | 613,389,348 | 6,134 |
| 其他政事 | 39,266 − 11,889 − 7,591 − 6,836 − 6,134（億元） | 6,816 |

「國防」按用途分，舊版另列的「國防部主管」6,901 億按機關分，後者仍缺原表頁碼，兩者不能相加。長條圖以各圖最大項為 100%，最短畫成 3%，不可用長度當作占總預算的百分比。原始比較表檔案的 SHA-256 為 `06366a268095084d404a5463ab83c514492aaa81ce4251b747b0c30649cdcc24`。

### 跨年比較的限制

- 114 年度減列約 2,076 億元可對照[行政院資料第 1 頁](https://www.ey.gov.tw/File/6FCE14244CDFD481?A=C#page=1)。舊圖凍結 1,381 億與卡片另述 2,600 多億，缺兩組逐筆清單、重複項目與統計時點，無法重算差額，已撤下這筆凍結額。個別金額取整後相減也可能與原表相差 1 億。
- 115 年度[減列約 480 億元](https://www.ey.gov.tw/Page/9277F759E41CCD91/7c278e63-b6b3-47c3-8177-1734bb5f0b9b)、[凍結約 348 億元](https://www.ey.gov.tw/File/F69CAB227DC1D5F4#page=4)。舊版凍結 1,190 件缺逐案清冊，已移除件數。凍結仍保留預算，請勿加進減列額。
- 依[預算法第 51、54 條](https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=T0020001)分辨議決期限與未完成審議時的執行規則。圖表從前一年 11 月 30 日算至三讀或查核日，114 年度至 2025-01-21 為 52 天，115 年度至 2026-08-14 為 257 天，116 年度截至 2026-12-31 為 31 天。這是寫死的數字，不會逐日增加。已移除的「史上最晚」等歷史比較缺完整歷年序列。

<a id="people"></a>

## 人物、政黨與民間評鑑

- [委員名單](public/members.json)按內政、外交及國防、經濟、財政、教育及文化、交通、司法及法制、社會福利及衛生環境分組，各有 13、15、14、14、14、14、14、15 人。姓名去重後 113 人。這份第 11 屆第 6 會期名單沒有附每人當時的原始頁面快照。與立法院核對時發現[陳雪生](https://www.ly.gov.tw/Pages/List.aspx?nodeid=46820)應為國民黨、[陳超明](https://www.ly.gov.tw/Pages/List.aspx?nodeid=46822)應為無黨籍，兩人對調仍會得到國民黨 52、民進黨 51、民眾黨 8、無黨籍 2。新版已一併修正名單與席次圖。表決規則見[立法院職權行使法第 6 條](https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=A0020058)。
- 立委個人頁對照[立法院第 11 屆名單](https://www.ly.gov.tw/Pages/List.aspx?nodeid=109)，選區和離職日對照 [LYAPI 立委資料](https://v2.ly.govapi.tw/legislators?屆=11&limit=200)。社群與網站由公開專頁、政黨網站、維基百科和 Wikidata 等尋找線索，逐頁比對公開名稱、簡介或交叉連結。每人每平台選列一個可辨識的公開頁面，排除私人帳號、後援會和單篇貼文。為減少不必要的聯絡，不列即時通訊帳號或加入好友連結。競選網站與連結專頁依頁面自述、對應的公開社群或活動內容比對，於名錄和個人卡片分別標示。連結及整理日期見名單的 `links` 和 `checkedAt`，不隨議案排程更新。空白代表尚未核實，收錄不代表平台認證或替貼文背書。[回報錯誤或補充來源](https://github.com/kcchien/ly-budget-board/issues/new)。
- [召委選舉報導](https://www.cna.com.tw/news/aipl/202610080048.aspx)可對照 16 席召委分布與[各委員會資料](public/data.js)。召委、所屬機關、進度摘要與人工列出的日期都不由排程更新。不能用召委黨籍推斷單一議程延後的原因。
- 公督盟評鑑採第 11 屆**第 5 會期**。先看[評鑑辦法](https://drive.google.com/drive/folders/1ZxQi3fZ8F2UYrwVYb1gIHJhVD0_0Q5PQ)、[成績表](https://docs.google.com/spreadsheets/d/1PtXbWdKCogDTm8hz3v13vRarEB9S4-o_/edit)、[10 月 7 日公布資料及附件五](https://ccw.org.tw/index.php/news/20261007)與[10 月 16 日說明](https://ccw.org.tw/news/20261016)。平均口頭質詢率 85.01%、法案及預算審查率 70.12% 與 4 名待觀察名單均屬公督盟評鑑。獲獎資格另有條件，不能只靠分數還原 30 名獲獎者。已依[公督盟評鑑原圖](https://ccw.org.tw/uploads/2026年/十月/第十一屆第五會期立委評鑑結果.jpg)核對 30 名，包括舊版漏列的財政委員會李坤城、郭國文、賴惠員。
- [國防爭議段落](public/index.html)的舊圖表列國民黨 510 案、民進黨 86 案、民眾黨 35 案，合計 631 案。這只驗證了加法。對照[批評報導](https://www.cna.com.tw/news/aipl/202612030333.aspx)與[馬文君回應](https://www.cna.com.tw/news/aipl/202612040124.aspx)，266 案、擬減列約 50.2 億、凍結約 458.6 億應按發言者與提案階段閱讀。初審凍結 215.8 億、減列 1.84 億、保留 40 案及政黨歸屬仍缺逐筆對照。要重算需取得提案單編號、科目、主提與連署、撤併案、初審決定及院會結果。新版移除分黨比較圖，整體數字採[12 月 14 日初審報導](https://news.ltn.com.tw/news/politics/breakingnews/5672641)的約數。

<a id="transcripts"></a>

## 會議逐字稿

[排程](.github/workflows/ivod-transcripts.yml)每天分次抓取近 7 天、議程含 116 年度中央政府總預算案的委員會與院會 AI 逐字稿（來源 LYAPI），放在獨立分支 [`data/ivod-transcripts`](https://github.com/kcchien/ly-budget-board/tree/data/ivod-transcripts)，網站不使用。AI 轉寫可能有錯字，不是官方紀錄，引用前請對照會議影片或公報。

先讀 `index.json`：`錯誤` 不是 null 代表清單沒有讀成功，不能當成沒有會議；每場的 `有逐字稿`、`失敗原因` 和 `檔案` 說明拿得到什麼。

```sh
gh api -H 'Accept: application/vnd.github.raw+json' 'repos/kcchien/ly-budget-board/contents/index.json?ref=data/ivod-transcripts'
git fetch origin data/ivod-transcripts && git show FETCH_HEAD:index.json
```

逐字稿把網址或 `git show` 裡的 `index.json` 換成該場的 `檔案`。

<a id="schedule"></a>

<a id="health"></a>

## 網站如何檢查更新和還原版本

健康頁的「這些資料怎麼來？」以案號 `311110241590000` 示範查證。2026-12-21 核對立法院議案頁與本站 `/api/agenda`，案名均為人行安全計畫業務費凍結 150 萬元書面報告，狀態為「審查完畢」；原件最後列 115 年 12 月 1 日委員會發文，公開資料的 `date` 為 `2026-12-01`。這是當次示範，不是固定的即時狀態；整份資料的 `at` 是擷取時間。動支依據與工程成效限制見[人行道逐案對照](#practice)。導覽獨立於健康服務，服務無法讀取時仍可查原件。

[資料健康狀態](https://ly-budget-board.pages.dev/#health)顯示[公開紀錄](https://ly-budget-board.pages.dev/api/health)的時間、涵蓋範圍和最近 24 次更新、讀回或異常。時間以台北為準。Cloudflare 每兩分鐘喚起 [正式站排程](worker/wrangler.toml)，資料滿三小時、跨日或到 05:48 才重抓。正式站即使沒有人瀏覽也會執行。Beta 沒有背景排程，開啟時才讀取正式站的公開資料，健康頁也顯示正式站的更新紀錄。來源更新和本站擷取之間仍有時間差。

1. **先檢查來源。** [議案](scripts/agenda.mjs)依全屆總數與分批筆數核對，檢查案號唯一性。[官方資料](scripts/official.mjs)核對會期、欄位和預算案號。案號消失、欄位不完整或三讀註記改掉，合計 10 筆以內就在更新紀錄列出案號並照常發布，因為上游也會更正先前的錯誤。超過 10 筆、全屆筆數增加超過兩成、資料集 20 任何會期或 42、46 第六會期筆數減少超過 5%，才會攔下並保留上次資料。門檻是本站維護規則。近七天無會議可接受，但整份會議來源不能空白。新聞個別中斷會標記，全部無法讀取則保留舊版。
2. **整批發布。** [更新程式](worker/cron.js)將議案、官方狀態與焦點分開寫入新版本，全部成功才切換共同的版本編號。[議事來源讀取](scripts/source.mjs)遇到逾時、斷線、HTTP 408 或伺服器錯誤，會對該筆請求再試一次。若來源指定等待時間，則不立即重送。整批失敗時保留上次成功日期及內容。第一次暫時性讀取失敗，最快 4 分鐘後重跑，連續失敗或完整性檢查不通過則至少等 15 分鐘。[Cloudflare KV](https://developers.cloudflare.com/kv/concepts/how-kv-works/) 在不同地區可能短暫讀到不同版本。可用三個介面的 `X-Snapshot` 標頭核對。瀏覽器遇到資料缺漏，可能顯示標記過的舊版或部署備份。
3. **從網站驗證。** 下次排程從公開網址讀回三份資料，核對版本和完整內容的 SHA-256 摘要。第一次不符會警示，至少五分鐘後重查，連續兩次失敗且上一版已驗過才自動還原。首次發布無舊版可還原。這能找出傳輸或發布錯誤，無法證明上游內容正確。個別新聞標題、文件和政策效果仍須查原件。
4. **維護通知。** 停止更新或逾預定時間 15 分鐘，站內每一頁都會標示。新聞來源讀不到標題、個別議案異動和待核對的會議只列在健康頁。新聞來源讀不到標題不發 Discord。Discord 在停止更新、重新核對成功時各送一次；個別提醒分開記錄與通知，不會因此漏報停止更新。送出失敗會重試。兩邊狀態用詞不同會列出兩份紀錄，不自行判定哪邊正確。若排程服務本身完全停止，站內仍可按時間判斷逾時，該排程無法自行送出通知。

## 官方資料涵蓋範圍

1. **提案狀態**。[資料集 20 第 6 會期範例](https://data.ly.gov.tw/odw/ID20Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&billName=&billOrg=&billProposer=&billCosignatory=&fileType=json)。第 11 屆從第 6 會期往第 1 會期查，同案號保留較新會期的第一筆，對照 LYAPI 進度，另取 10 個固定案號顯示在預算專區。本次共命中 11 列，114 年度總預算同號出現在第 2 會期第 1、7 次，狀態與檔案相同。新案和新會期需改程式才會納入。
2. **排審**。從台北當天起算七天，按日期、委員會、會議編號核對。第 11 屆第 6 會期 LYAPI 逐日會議須取得整批，八組在會期內都要有紀錄。以固定網址回查立法院議事網的標題、開會日期與時段、議程全文及有列出的召集人和地點。兩者不符、頁面讀不到，或只有[資料集 42](https://data.ly.gov.tw/getds.action?id=42)列出時，那一場標為「待核對」並寫明原因，其他資料照常更新。上次列出、還沒開的場次從兩份資料消失時，議程註明已移除，到開會日為止；一次少掉超過 10 場才視為來源異常，保留上次資料。取消或改期仍須查原公告。兩邊都沒列的會議仍可能漏掉。休會時不強求八組都有預算議程。

議題場次依台北當日重新篩選當日至第七天，以用詞比對官方預報全文，舊版缺全文時用摘要，可能漏配或誤配，不表示特定案號已排審。只使用原件明列的本場影音連結；未取得時保留本場原件、官方直播及影音查詢入口。本站沒有可核對的逐人發言順序與質詢主題來源，因此不從召委、提案人或議程推測。場次標示整理時間，超過四小時、來源失敗或備份均提醒重查。行事曆僅供來源成功、非備份、完整時段且尚未開始的新鮮預報，點擊下載時再次檢查來源狀態，含提前 15 分鐘提醒，不會自動同步異動；通知取決於匯入軟體與裝置設定。

   - 以「116年度中央政府總預算」或「116年度總預算」連續文字辨識，忽略空白。只列有文字依據的場次，其他年度解凍案不計。例見[內政 12 月 21 日](https://ppg.ly.gov.tw/ppg/sittings/2026121789/details?meetingDate=115%2F12%2F21)與[12 月 23 日](https://ppg.ly.gov.tw/ppg/sittings/2026121792/details?meetingDate=115%2F12%2F23)。排進議程不代表已審完。資料未取得、過期與查無排審分開標示。
   - [Beta 議程](https://beta.ly-budget-board.pages.dev/calendar.json)只在部署時核對一次。正式站已有逐場核對的資料時，Beta 優先顯示正式站資料。公開 API 與健康頁沿用正式站。[Beta 事件清單](https://beta.ly-budget-board.pages.dev/focus.json)於部署時用核對過的議案快照和當次新聞重算，不收推薦，沒有第二份背景排程。2026 年 12 月 20 至 26 日核對 25 場常設委員會會議，20 場列有 116 年度總預算，非委員會會議另計。
   - 委員會列表的分項於 2026-12-21 重新核對，四階段只適用各筆所列會議及機關範圍，不代表全會或完整預算進度。看板八會摘要、委員會列表與詳情、分享頁、分享文字及圖卡共用逐筆階段、範圍、補充與原件頁碼，不再採用舊全會摘要或單一進度。多階段並列，圖卡明示完整範圍與來源須查分享頁；階段文字與亮格共用定義。財政三筆只依議程列結果待查，不推定全會未審；另有獨立議事錄的其他機關結果與來源均保留。只有預報不亮格，過期預報標結果待查。部分決議不等於初審完成，保留案不單獨證明須進協商。階段只看有沒有審完，要不要交黨團協商另列一欄：議事錄或主席宣告寫明時才標須交或不須交，其他標官方紀錄沒寫。
   - 本次核對的議事錄：[陸委會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120393/PPGB60500_4000_20850_1151216_0001.pdf#page=35)、[內政部本部、國土署等](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026110690/PPGB60500_4000_20850_1151130_0006.pdf#page=110)、[外交部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120418/PPGB60500_4100_20723_1151218_0001.pdf#page=84)、[農業部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026102923/PPGB60500_4200_20869_1151112_0003.pdf#page=2)、[國發會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026112663/PPGB60500_4200_20869_1151209_0007.pdf#page=3)、[經濟部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120308/PPGB60500_4200_20869_1151218_0003.pdf#page=2)、[公平會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026112552/PPGB60500_4200_20869_1151202_0003.pdf#page=2)、[教育部及所屬](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120291/PPGB60500_2300_21012_1151214_0003.pdf#page=80)、[核安會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120289/PPGB60500_2300_21012_1151214_0012.pdf#page=4)、[中研院](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120288/PPGB60500_2300_21012_1151209_0005.pdf#page=2)、[運安會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120306/PPGB60500_2400_20991_1151218_0001.pdf#page=3)、[數位發展部、資安署](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120305/PPGB60500_2400_20991_1151218_0001.pdf#page=11)、[立法院](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111106/PPGB60500_4300_20916_1151202_0003.pdf#page=15)、[考試院](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026112556/PPGB60500_4300_20916_1151209_0003.pdf#page=36)、[勞動部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026112662/PPGB60500_4500_20999_1151209_0002.pdf#page=2)。國防部仍採原列的 12/14 報導且明示逐筆提案未核對。八筆尚未核對會後結果的機關紀錄只列已核對的排定事項，不引用原摘要的結果說法。2026-12-21 再查七場原始議程：國安局 12/16 與稅務機關、土地銀行 12/16 明列「僅詢答」；金管會附屬單位 12/14、交通 12/14 明列處理；文化部 12/17、法務部 12/17、環境部 12/16 列續審。這些是排定事項，不是會後結果。原件：[國安局 12/16](https://ppg.ly.gov.tw/ppg/sittings/2026121160/details?meetingDate=115%2F12%2F16)、[金管會附屬單位 12/14](https://ppg.ly.gov.tw/ppg/sittings/2026120929/details?meetingDate=115%2F12%2F14)、[賦稅署、各區國稅局 12/16](https://ppg.ly.gov.tw/ppg/sittings/2026120930/details?meetingDate=115%2F12%2F16)、[文化部 12/17](https://ppg.ly.gov.tw/ppg/sittings/2026121148/details?meetingDate=115%2F12%2F17)、[氣象署、觀光署 12/14](https://ppg.ly.gov.tw/ppg/sittings/2026121040/details?meetingDate=115%2F12%2F14)、[法務部 12/17](https://ppg.ly.gov.tw/ppg/sittings/2026121042/details?meetingDate=115%2F12%2F17)、[環境部 12/16](https://ppg.ly.gov.tw/ppg/sittings/2026120925/details?meetingDate=115%2F12%2F16)。部分場次已提供 Word 議事錄，本次未將未核對的內容推成完成階段。會議日期、報導日期與本次整理日期分開標示。
   - 2026-12-23 再核對，下列結果取代上一點中金管會附屬單位、賦稅署與土地銀行、文化部、氣象署與觀光署、法務部、環境部的排定紀錄。國安局仍只有排定紀錄。議事錄：[法務部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121042/PPGB60500_4300_20916_1151221_0004.pdf#page=80)、[環境部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120925/PPGB60500_4500_20999_1151223_0002.docx)（只有 Word 檔）、[氣象署、觀光署、航港局](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121040/PPGB60500_2400_20991_1151221_0001.pdf#page=2)、[金管會附屬單位](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120929/PPGB60500_2100_20988_1151221_0001.pdf#page=12)、[賦稅署與土地銀行](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026120930/PPGB60500_2100_20988_1151221_0002.pdf#page=25)、[文化部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121148/PPGB60500_2300_21012_1151221_0003.pdf#page=47)。機關合計與保留案數由本站依議事錄加總。監察院、行政院本部與僑委會的議事錄尚未公布，只列新聞報導。僑委會一則是中央社訊息服務刊出的新聞稿。
   - 2026-12-24 再核對。12 月 21 日至 24 日的結果，議事錄待公布，依立法院[官方完整會議影片](https://ivod.ly.gov.tw/Play/Full/1M/17937)中主席的宣告列示，各筆附影片連結。查核用的是 AI 轉寫逐字稿，可能有同音錯字，只用來找宣告，不能取代議事錄。內政、經濟兩會主席宣告本會公務預算全部審完、須交黨團協商，據此更新陸委會、內政部、行政院本部、農業部、國發會的階段。教育及文化、財政兩會主席沒有說是否須交協商，標官方紀錄沒寫。影片沒有逐項念出的金額依新聞報導，各筆另附連結並註明。人事總處（11/11）、中央銀行（12/02）、公路局（11/30）、交通部本部（12/02）依已公布的議事錄補列。
   - 2026-12-25 依立法院的[審查分配表](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00255.pdf#page=3)（116 年度總預算案分給各委員會的機關名單）逐一核對，補列 13 筆。依議事錄：[海委會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026102206/PPGB60500_4000_20850_1151111_0004.pdf#page=50)、[客委會、中選會、黨產會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111949/PPGB60500_4000_20850_1151207_0012.doc)、[退輔會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111737/PPGB60500_4100_20723_1151204_0004.pdf#page=2)、[台電、台糖](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026110999/PPGB60500_4200_20869_1151201_0015.pdf#page=4)、[財政部本部等](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111210/PPGB60500_2100_20988_1151130_0005.pdf#page=6)、[國科會](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026103028/PPGB60500_2300_21012_1151111_0009.pdf#page=2)、[故宮](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026103027/PPGB60500_2300_21012_1151104_0007.pdf#page=2)、[運動部](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111220/PPGB60500_2300_21012_1151207_0009.doc)、[工程會、數位產業署](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026111219/PPGB60500_2400_20730_1151130_0004.pdf#page=7)、[NCC](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026110556/PPGB60500_2400_20730_1151111_0005.pdf#page=4)。依主席在會議影片中的宣告：[臺灣金控、臺灣菸酒、財政部印刷廠](https://ivod.ly.gov.tw/Play/Full/1M/17931)。[國防部](https://ivod.ly.gov.tw/Play/Full/1M/17902)與[國安局](https://ivod.ly.gov.tw/Play/Full/1M/17909)也改採會議影片，不再只靠新聞或議程。台灣中油、台灣自來水與經濟部主管的 4 個基金，本會期所有會議都查不到審查紀錄，標為還沒列出。台電、台糖、金管會附屬單位、中央銀行、農業部與國發會所屬基金的議事錄沒有「審查完竣」四個字，但逐項列出結果且沒寫要續審，本站據此標初審完。只有 Word 檔的議事錄沒有頁碼可附。
   - 2026-12-28 更正勞動部主管公務及非營業基金預算（12/02，社會福利及衛生環境委員會第 8 次會議）：改標須交黨團協商。議事錄沒寫，依[立法院公報](https://ppg.ly.gov.tw/ppg/download/communique1/work/115/93/LCIDC01_1159303_00002.doc)（Word 檔，約 329 MB）所載主席宣告。同一公報中，職災預防及重建中心預算書案不須交。本次只更正這一筆，其他機關沒有重新核對。
   - 2026-12-28 更正環境部主管公務及基金預算（12/16，社會福利及衛生環境委員會第 10 次會議）：改標須交黨團協商。議事錄沒寫，依[立法院完整會議影片](https://ivod.ly.gov.tw/Play/Full/1M/17911)約 8 小時 2 分處主席的宣告。查核用的是 AI 轉寫逐字稿，可能有同音錯字；這場公報尚未刊出，刊出後再核對。同場宣告 4 家財團法人預算書不須交。本次只更正這一筆，其他機關沒有重新核對。
   - 2026-12-28 再核對。當天的結果議事錄待公布，依主席在完整會議影片中的宣告：[外交及國防](https://ivod.ly.gov.tw/Play/Full/1M/17946)、[財政](https://ivod.ly.gov.tw/Play/Full/1M/17942)、[交通](https://ivod.ly.gov.tw/Play/Full/1M/17945)、[教育及文化](https://ivod.ly.gov.tw/Play/Full/1M/17948)。查核用的是 AI 轉寫逐字稿，可能有同音錯字，議事錄公布後再核對。財政委員會主席宣告須交黨團協商的是本會公務預算，因此土地銀行、輸銀與債務基金仍標官方紀錄沒寫。僑委會依同場外交及國防委員會影片宣讀的 12/21 議事錄更正，原先引用的新聞減列 1,000 萬元不再採用。12/21 至 12/24 的結果改依新公布的議事錄：[交通 12/21](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121803/PPGB60500_2400_20730_1151228_0001.doc)、[財政 12/21](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121896/PPGB60500_2100_20988_1151228_0002.docx) 與 [12/23](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121897/PPGB60500_2100_20988_1151228_0006.docx)（兩個連結是同一份檔案）、[教育及文化 12/21、12/23](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121571/PPGB60500_2300_21012_1151228_0003.docx)、[經濟 12/24](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121795/PPGB60500_4200_20869_1151228_0002.docx)。都只有 Word 檔，沒有頁碼可附。內政、司法及法制、社會福利及衛生環境三會的議事錄尚未公布。文化部與運動部的續審日期依[12/30](https://ppg.ly.gov.tw/ppg/sittings/2026122322/details?meetingDate=115%2F12%2F30)與[12/31](https://ppg.ly.gov.tw/ppg/sittings/2026122323/details?meetingDate=115%2F12%2F31)議程。
   - 2026-12-30 再核對。下列結果的議事錄已公布，取代原本的影片宣告與新聞金額：[總統府主管](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121568/PPGB60500_4300_20916_1151230_0007.docx)、[監察院](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121569/PPGB60500_4300_20916_1151230_0002.docx)、[司法院](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121570/PPGB60500_4300_20916_1151230_0002.docx)（三場是同一次會議，內容相同）、[財政](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026122438/PPGB60500_2100_20988_1151230_0002.docx)、[故宮](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026122316/PPGB60500_2300_21012_1151230_0006.docx)。其他標「議事錄待公布」的場次，同日查詢尚未掛出。立法院公報可查到的最新會議日期是 12 月 15 日，影片宣告的項目還不能核對逐字紀錄。查核日與逾期天數不變。
   - 2026-12-30 晚間再核對。教育及文化委員會當天審完[文化部及所屬、所列基金與三個行政法人](https://ivod.ly.gov.tw/Play/Full/1M/17953)，議事錄待公布，依主席在完整會議影片中的宣告：審查完竣（影片約 7 小時 36 分處），第 94、95、100 到 104、111、118 案保留送協商，三個行政法人不須交黨團協商。影片逐字稿沒有文化部本身預算是否須交黨團協商的宣告。當天新增的凍結金額只有新聞報導，未列入。凍結 600 萬元與 1,200 萬元兩筆依[12/17 議事錄](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121148/PPGB60500_2300_21012_1151221_0003.pdf#page=47)。查核用的是 AI 轉寫逐字稿，議事錄公布後再核對。
   - 2026-12-31 再核對。新公布的議事錄取代影片宣告與新聞金額：[內政 12/23、12/24](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121791/PPGB60500_4000_20850_1151231_0007.doc)、[外交及國防 12/14、12/16](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121158/PPGB60500_4100_20723_1151231_0001.docx)（都只有 Word 檔）。行政院本部經貿談判業務的凍結，原依新聞寫「總談判代表派任後才能動支」，議事錄的併案決議是提出書面報告後動支，已更正。國防部減列合計由本站依議事錄兩項加總；原列的新聞凍結估算不再採用。教育及文化委員會當天審完[運動部及所屬、運動發展基金與三個行政法人](https://ivod.ly.gov.tw/Play/Full/1M/17956)，議事錄待公布，依主席在完整會議影片中的宣告（影片約 5 小時 19 分處）：審查完竣，三個行政法人不須交黨團協商，運動部本身預算是否須交沒有宣告。查核用的是 AI 轉寫逐字稿，議事錄公布後再核對。立法院公報可查到的最新會議日期是 12 月 15 日。
   - 2027-01-01 再核對。陸委會與內政部本部、國土署兩筆原本仍寫「議事錄待公布」，改依已公布的[內政 12/23、12/24 議事錄](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026121791/PPGB60500_4000_20850_1151231_0007.doc)：本會公務預算全部審完、須交黨團協商，結果不變。財政 12/28 議事錄官方改掛[新版檔案](https://ppg.ly.gov.tw/ppg/SittingAttachment/download/2026122438/PPGB60500_2100_20988_1151231_0002.docx)，與前一版比對只有文字修訂、金額相同，網站連結改指新版。其他標「議事錄待公布」的場次，同日查詢尚未掛出。立法院公報可查到的最新會議日期是 12 月 15 日。
3. **涵蓋範圍**。[資料集 46](https://data.ly.gov.tw/odw/ID46Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&fileType=json)共 2,599 列，案名含「116年度中央政府總預算」的 4 列是相關文件。會議編號不代表開會日期，排審另依上列規則核對。

排程不查總統令，也不更新卡片分組、圖表、評鑑、教學題或政黨摘要。

<a id="replay"></a>

## 唯讀重算

在倉庫根目錄用 Node.js 24 和支援下列語法的終端機執行。程式從公開來源重新下載資料，暫存在本機記憶體，與正式站比較。不需 Cloudflare 金鑰，也不更新伺服器。資料隨時間變動，重跑可得到當下結果，無法還原過去的完整快照。

```sh
node --input-type=module <<'JS'
import {collectAgenda} from './scripts/agenda.mjs'
import {officialReport} from './scripts/official.mjs'
const status=await officialReport(await collectAgenda())
const {schedule}=status
const res = await fetch('https://ly-budget-board.pages.dev/api/status')
if (!res.ok) throw Error(String(res.status))
const live = await res.json()
const entries = Object.entries(status.items)
console.log('案號數', entries.length, '與正式站不同', entries.filter(([k,v]) => live.items?.[k] !== v))
console.log('正式站更新時間', live.updatedAt, live.schedule?.updatedAt)
console.log('本次資料集 46', schedule.dataset46)
for (const [name, value] of Object.entries(schedule.committees)) {
  console.log(name, value.count, '正式站', live.schedule?.committees?.[name]?.count)
}
JS
```

若出現差異，先核對兩次抓取時間與上游原文。相同只表示用同一組規則能重算出站上數字，仍須另查原件。

<a id="practice"></a>

## 「換你審預算」的題目從哪裡來？

[115 年度凍結案例清單](https://ly-budget-board.pages.dev/#freezes)沿用下列五案，不是完整刪凍清單，也不代表重要性排名。機關篩選依函文主管機關；金額排序只用各案決議凍結額，以新臺幣元儲存，不混入原編、減列、提案額或後續動支額。軍服案的 88,401,000 元採陸軍報告所列定額服裝費凍結額，不以年度服裝點數經費回推。原始摘要與後續紀錄的查證日期仍為 2026 年 12 月 19 日。

這五案是 115 年度中央政府總預算的教學選樣。2026 年 12 月 19 日，AI 從[立法院資料集 46](https://data.ly.gov.tw/odw/ID46Action.action?term=11&sessionPeriod=06&sessionTimes=&meetingTimes=&fileType=json)第 11 屆第 6 會期的案名找出「凍結」，再循議案編號查閱關係文書與審議進度。選入條件是有可公開查閱的決議、機關答覆、具體金額與可供討論的生活問題。這會偏向已有書面回應的案件。五案都曾凍結，不能拿來估算刪凍比例或比較政黨。

| 練習 | 機關函及附件（PDF 檔案頁碼） | 委員會紀錄與證據範圍 |
| --- | --- | --- |
| [人行道](https://ly-budget-board.pages.dev/#case/walk) | [內政部第 1、3、4 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00152.pdf#page=3)列業務費原編 6,500 萬元、法定 6,330 萬 1 千元。凍結 150 萬元不能從法定數再扣一次。 | [議案 311110241590000](https://ppg.ly.gov.tw/ppg/bills/311110241590000/details)及[處理情形一覽表第 6 案](https://ppg.ly.gov.tw/ppg/RootPath/download/Dpaper/1154002128/1154002128_0_0.pdf#page=1)確認得以動支，無法證明某處已完工。 |
| [大學招生](https://ly-budget-board.pages.dev/#case/college) | [教育部第 3 至 4 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00188.pdf#page=3)列新增決議（二）及教育部對招生制度的說明。 | [議案 311110237870000](https://ppg.ly.gov.tw/ppg/bills/311110237870000/details)。不能由報告內容倒推個別提案人動機。 |
| [偏鄉醫師](https://ly-budget-board.pages.dev/#case/doctor) | [退輔會第 2 至 4 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/03/LCEWA01_110603_00155.pdf#page=2)決議（十）。114 年留任率用 34 除以 42，執行率則是經費指標。 | [議案 321110239300000](https://ppg.ly.gov.tw/ppg/bills/321110239300000/details)。[公報第 3 頁](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/90/LCIDC01_1159003_00001.pdf#page=3)討論事項三第 7 案。 |
| [榮家整建](https://ly-budget-board.pages.dev/#case/care) | [退輔會第 2 至 4 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/03/LCEWA01_110603_00158.pdf#page=2)決議（十三）。全案經費和岡山榮家走廊的經費分列，分組提案不重複加總。 | [議案 321110239330000](https://ppg.ly.gov.tw/ppg/bills/321110239330000/details)。[公報第 4 頁](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/90/LCIDC01_1159003_00001.pdf#page=4)討論事項三第 9 案。 |
| [軍服供應](https://ly-budget-board.pages.dev/#case/uniform) | [國防部第 3 至 4 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/02/LCEWA01_110602_00126.pdf#page=3)決議（三十四），陸軍引述提案並列出貨數。135,348 除以 136,496 約為 99.16%。 | [議案 311110236150000](https://ppg.ly.gov.tw/ppg/bills/311110236150000/details)。出貨率不能推算各站每個品項的供貨率。[委員會附件第 4 頁第 27 案](https://ppg.ly.gov.tw/ppg/RootPath/download/Dpaper/1154100825/1154100825_0_0.pdf#page=4)列定額服裝費凍結 10%，金額採陸軍報告所列，不以年度服裝點數經費回推。 |

大學招生案可查[教育及文化委員會公報（Word，約 26 MB）](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/work/115/89/LCIDC01_1158902_00002.doc)或[公報 PDF](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/89/LCIDC01_1158902_00001.pdf)。本次核對 Word 版，搜尋「推動及改進大學招生制度」對到第四案，再查「第4案准予動支」。

軍服案在不同文件的序號不同，請以決議（三十四）和國防部文號 1151610605 核對。[11 月 4 日公報第 13 頁](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/87/LCIDC01_1158701_00001.pdf#page=13)列在討論事項第 7 案，[第 111 頁](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/87/LCIDC01_1158701_00001.pdf#page=111)記錄同意動支的範圍包含第 1 至 43 案。

退輔會兩案的處理結果見[立法院公報第 115 卷第 90 期第三冊第 65 頁](https://ppg.ly.gov.tw/ppg/PublicationOfficialGazettes/download/communique1/final/pdf/115/90/LCIDC01_1159003_00001.pdf#page=65)。討論事項三共 12 案，委員會均同意動支、提報院會。若文件載入較慢或頁碼定位失效，從議案頁選「關係文書 PDF」或對應會議的「相關公報」，對照上表頁碼。

### 哪些是 AI 的判斷？

- **原件**記載決議與機關說法。提案人姓名只有在附件明載時才引用，收文者與副本收件人不足以證明提案身分。機關自述的執行成效仍須另找獨立證據。
- **AI 編輯**負責挑選、白話摘要、題目、四個選項與延伸追問，沒有獨立人工審稿。這些選項用來練習，未必是當時正式表決的選項。為了比較不同觀點，讀者在選擇前會看到決議後才提出的機關報告。
- **讀者**決定什麼理由足以支持刪凍。選項沒有分數、政治傾向分析或群眾統計。可略過或改選，選擇只影響當頁顯示，不寫入儲存空間或送往伺服器。
- **程式**從[固定案例資料](public/cases.js)讀取內容，由[教學頁](public/learn.js)的 `caseLesson` 顯示。每個選項配一個預先寫好的反思問題，揭曉的決議、資料與案件追問均相同。沒有即時模型推論。議事排程不改寫案例，更新須重新查閱原件、修改案例與本表，經測試後部署。

### 如何重查五案？

在專案根目錄使用 Node.js 24 執行[唯讀核對工具](scripts/check-cases.mjs)。第一行下載立法院公開資料，第二行用模擬資料[測試誤判情境](test/check-cases.test.mjs)，可離線執行。兩者都不改寫案例、網站或查證日期。

```sh
node scripts/check-cases.mjs
node --test test/check-cases.test.mjs
```

1. 用議案編號和完整 PDF 網址對照[資料集 46「委員會審議之議案」](https://data.ly.gov.tw/odw/getds.action?id=46)的 `docUrl` 和[資料集 3「報告事項」](https://data.ly.gov.tw/odw/getds.action?id=3)的 `pdfUrl`。兩邊都要唯一命中，且同屬第 11 屆第 6 會期、同一會議，案名相同。案名中的「預算凍結」與「書面報告」之間須有完整金額和單位，不能用其他預算數字代替。
2. [資料集 23「報告事項決定」](https://data.ly.gov.tw/odw/getds.action?id=23)沒有案號。用會次、報告事項編號和完整案名對到同一筆院會決定，核對交付的委員會和處理方式。這只查到交付階段，後來是否同意動支要看上表的委員會紀錄。
3. 看每案的標示與程式結束碼。**1** 表示下載失敗、欄位缺漏、重複、格式或內容不符，須回查原件。**2** 表示仍有待人工核對的金額。**0** 僅代表所有受檢欄位相符。其他會期、其他金額寫法或新增案例都須另外確認比對規則。

2026 年 12 月 19 日重查三份索引，依序為 2,599、2,447、2,291 筆。五案都能對到交付決定。四案的凍結額與案名相符，軍服案名只列決議（三十四），所以**本次結束碼為 2**。請查[陸軍報告第 3 頁](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/02/LCEWA01_110602_00126.pdf#page=3)的「定額服裝費」8,840 萬 1 千元。工具沒有下載 PDF 比對內文，原網址下的文件可能改版。三份索引均來自立法院議事暨公報資訊網，只能查欄位是否一致，不能當成三份獨立佐證。

### 建議採用的案例更新流程

以下是新稿與修訂稿的審查建議。現有五案仍缺獨立人工審稿，線上排程也沒有自動發布 AI 草稿。

1. **先逐項找證據。** AI 可以找候選案件、比對版本、起草白話文。每句可查證的敘述都附年度、科目、決議編號、發言者、頁碼與原文。把審查理由、機關答覆、委員會決定分開。報告裡轉述決議的段落和機關自述來自同一份文件，另找院會議事錄或原決議核對。兩個模型回答相同也不增加證據。
2. **留下不同觀點。** 談影響時，標清楚誰主張、誰受影響、還缺什麼資料。例如主管機關關注人行道工程進度，輪椅使用者關心最窄處能否通行。要知道某一段路的結果，先確認它用的是同一筆計畫經費，再找執行、驗收紀錄與使用者經驗。缺少資料就直說，不能把「同意動支」寫成「已改善」，也不由 AI 推測動機或裁定刪凍合理性。
3. **發布前由另一人核對原件。** 在變更請求中列出新舊差異、查證日期與仍有爭議的地方。由未參與起草的人核對數字、單位、條件、時序、引文和觀點歸屬。若來源衝突、關鍵證據缺漏或未經複核，暫不發布該變更。發現舊文有誤，先標明疑義或撤下錯誤敘述，再附依據更正。索引重查日期與內容查證日期分開記錄。

<a id="civics"></a>

## 立法院入門四堂課

[四堂課](public/civics.js)的校舍漏水、補助申請與週三開會是虛構情境。各校經費來源及工程分工可能不同。最後一課改用公開報導，考的是能否從一句話推得結論，不對政治立場評分。AI 協助整理與出題，沒有獨立人工審稿。進度只在這次開啟的網頁裡計算，重新載入就歸零。

1. **誰管錢？** 依[憲法第 59、63、70 條](https://www.president.gov.tw/Page/94)，行政院提出中央政府總預算案，立法院審議，不能提議增加支出。[釋字第 391 號](https://cons.judicial.gov.tw/docdata.aspx?fid=100&id=310572&rn=17214)說明，立法院可合理刪減，不能以總額不變為由，自行挪減一項來增加另一項。這項限制針對預算案的審議。 [憲法增修條文第 3、4 條](https://www.president.gov.tw/Page/95)說明立委的質詢權、113 席與四年任期。
2. **什麼時候開會？** [憲法第 68、69 條](https://www.president.gov.tw/Page/94)規定，每年兩次常會，從 2 月到 5 月底、9 月到 12 月底。必要時可延長原會期。休會期間，經總統咨請或至少四分之一立委請求，可另開臨時會。[實際開議與休會日期](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37532)須看當期安排。[週一、三、四常開委員會，週二、五常開院會](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=5255&pid=231880)，[院會可調整或合併會次](https://www.ly.gov.tw/Pages/List.aspx?nodeid=150)。
3. **誰排議程、誰主持？** [秘書長編擬院會議程，程序委員會審定](https://www.ly.gov.tw/Pages/List.aspx?nodeid=151)。常設委員會每會期互選兩位召委，輪流主持，可參考[外交及國防委員會輪值決議](https://www.ly.gov.tw/File/Attach/221073/File_19745795.pdf#page=183)。[院長通常主持院會](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=56516&pid=260547)。[黨團協商紀錄](https://ppg.ly.gov.tw/ppg/SittingAttachmentCapp/download/2025070103_1.pdf#page=1)可見院長主持、黨團總召等人代表黨團發言。排入議程或達成協商共識，都不代表預算已三讀。 **二讀和三讀差在哪？** [法律案與預算案須經三讀](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37534)。通常一讀付委，也可能逕付二讀。二讀討論實質內容，三讀表決全案。除內容互相牴觸或牴觸憲法、其他法律外，三讀只能修正文字。
4. **怎麼讀新聞？** [中央社 2026 年 12 月 4 日報導](https://www.cna.com.tw/news/aipl/202612040124.aspx)中搜尋「458.6」。這是報導引述馬文君說明個人原始提案，另提首輪合計約 214.5 億元。不能用這段發言推定個人提案最後通過多少。[12 月 14 日初審報導](https://news.ltn.com.tw/news/politics/breakingnews/5672641)列出的 215.8 億元是初審公開部分合計，時間及範圍不同，另見[國防提案對照](#people)。

### 人行道單案證據串接（#5）

2026-12-21 重新讀取正式站 `cases.js`、`learn.js`，確認既有教學的後續仍放在作答後，未列個別決議編號。新增查證入口保留教學；年度、機關、計畫、用途別及凍結額逐項比對，不自動合併相似標題。

- [機關函文與報告](https://ppg.ly.gov.tw/ppg/download/agenda1/02/pdf/11/06/04/LCEWA01_110604_00152.pdf#page=1)：PDF 第 1 頁（報 1013）為 115-10-07 台內國字第 1150813080 號函，115-10-21 印發。明引「內政部主管第 2 項新增決議（六）」及審查總報告第一冊第 84 至 85 頁。第 3 頁（報 1015）列預算與決議摘要；第 4 至 5 頁（報 1016 至 1017）為機關辦理情形及其主張的凍結影響。第 3 至 5 頁為影像，已逐頁讀圖，不以無文字層判定空白。
- [動支附件](https://ppg.ly.gov.tw/ppg/RootPath/download/Dpaper/1154002128/1154002128_0_0.pdf#page=1)：PDF 第 1 頁第 6 案列同年度、機關、第 7 目、計畫、業務費及 150 萬元，決議欄為「得以動支」。[議案 311110241590000](https://ppg.ly.gov.tw/ppg/bills/311110241590000/details)列 115-12-01 委員會發文，不能據此斷言表決日或帳務解除日。附件未列原決議編號，需回對機關函文。
- 缺口：原始提案單及併案過程、原始核定計畫與法定預算書、審查總報告第一冊第 84 至 85 頁與個別決議通過日期、同筆業務費實支及付款明細、成果驗收及成效前後測。正式決議目前依機關函文引用，未冒稱已讀審查總報告原件。機關稱截至 115 年 8 月底核定 869 案，屬整體計畫陳述，不能代替本筆業務費支出或完工證據。
- 搜尋找到國土署 115 年度預算書候選網址 `https://www.nlma.gov.tw/uploads/files/34875f2506980704a00a3894d5bd460f.pdf`，但本次 HTTP 回應為防護頁，未採用搜尋摘要作已核實證據。立法院原件直接 HTTP 存取曾回 403；先開官方議案頁，再由同站瀏覽器讀取附件成功。

<a id="participation"></a>

## 民眾參與管道

`#act` 六卡最後查核：2026-12-21。連結與受理範圍以各機構原始頁為據，電話與信箱只列機構公開窗口；本次僅讀頁、核對連結，沒有送件、登入、寄信或撥號。

- 立委、黨團與委員會：[本屆立委](https://www.ly.gov.tw/Pages/List.aspx?nodeid=109)、[黨團](https://www.ly.gov.tw/Pages/List.aspx?nodeid=125)、[委員會窗口](https://www.ly.gov.tw/Pages/List.aspx?nodeid=126)。站內名錄只協助找人，聯絡資料回官方頁核對。
- 請願：[書面送件要求](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37529)、[程序](https://www.ly.gov.tw/Pages/List.aspx?nodeid=152)、[總機與地址](https://www.ly.gov.tw/Pages/List.aspx?nodeid=130)。總機 02-2358-5858 是查詢窗口；寄送至 100220 臺北市中正區中山南路 1 號立法院。沒有將一般信箱列為請願受理頁。
- 意見與旁聽：[議事網會議區](https://ppg.ly.gov.tw/ppg/#section-2)有「公聽會」篩選與各場通知單，書面意見須詢問該場承辦單位，不能保證開放發言。[院會旁聽說明](https://www.ly.gov.tw/Pages/Detail.aspx?nodeid=217&pid=37540)明載民眾團體於三個上班日前附申請表及名冊，申請前先洽議事處會務科辦公電話 02-2358-5738，傳真 02-2358-5112，可傳真或備函申請，不據此推定個人資格；其[預約連結](https://www.ly.gov.tw/Pages/List.aspx?nodeid=147)現為「國會參訪」日曆，卡片不再提供此連結作為旁聽入口，並明示用途差異。[IVOD](https://ivod.ly.gov.tw/)僅供觀看。
- 行政端：[提議](https://join.gov.tw/idea/propose/search)、[附議](https://join.gov.tw/idea/index)、[範圍 FAQ](https://join.gov.tw/faq/detail/c80465b3-b1d0-463d-b09f-d5c22aa9163c)及[主管機關信箱清單](https://join.gov.tw/govcontact/index)。提議檢核、附議門檻與正式個案陳情分開說明，回應不代表實施。
- 監察院：[網路陳情流程](https://cybsbox.cy.gov.tw/CYBSBoxSSL/complaint/desc)、[受理與保密說明](https://cybsbox.cy.gov.tw/CYBSBoxSSL/complaint/descConfirm)。保密需求改書面或親至受理中心，不承諾網路管道適用所有案件。[審計部全民監督](https://www.audit.gov.tw/p/423-1000-6.php?Lang=zh-tw)受理財務監督事項，列出信箱諮詢專線 02-2392-7799 及 120 小時確認信限制；法令諮詢與興革建議另循審計建言。
- 長期監督：[公督盟志工參與](https://ccw.org.tw/donation/volunteer)與該頁公開的 02-2367-1571、ccw@ccw.org.tw 屬民間團體窗口，不當成政府送件管道；[中選會為民服務](https://web.cec.gov.tw/central/menu/6)提供選務聯絡與選舉罷免表單，資格及期限回各項公告核對。

查核只證明當次入口可讀與所列內容相符，不證明實際受理、名額、後續處理速度或機構採納。外站變動、登入、驗證信與個人資格仍需由當事人確認。

外站實測限制：移除國會參訪預約頁後，18 個不同的 HTTPS 入口中，16 個以瀏覽器取得 HTTP 200 並核對標題及內容；監察院陳情流程及受理說明兩頁回 HTTP 403「Just a moment...」網站驗證，未繞過或測試表單。監察院範圍、郵寄地址與保密方式僅依官方頁的搜尋索引內容核對，不能宣稱完成網路受理測試；卡片保留書面替代方式。
