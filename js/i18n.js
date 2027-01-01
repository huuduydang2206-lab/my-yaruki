const I18N = (() => {
      const exact = new Map(), patterns = [], memo = new WeakMap(), ATTRS = ['title', 'aria-label', 'placeholder', 'data-placeholder'];
      let lang = 'en';
      String.raw`🔑 Đăng nhập / Đăng ký|🔑 Log in / Sign up|🔑 ログイン / 登録|🔑 登录 / 注册|🔑 Вход / Регистрация
🔁 Đổi tài khoản|🔁 Switch account|🔁 アカウント切替|🔁 切换账号|🔁 Сменить аккаунт
🔒 Đổi mật khẩu|🔒 Change password|🔒 パスワード変更|🔒 修改密码|🔒 Сменить пароль
🚪 Đăng xuất|🚪 Log out|🚪 ログアウト|🚪 退出登录|🚪 Выйти
🗑 Xóa tài khoản|🗑 Delete account|🗑 アカウント削除|🗑 删除账号|🗑 Удалить аккаунт
Khách|Guest|ゲスト|访客|Гость
Đăng nhập|Log in|ログイン|登录|Войти
Đăng ký|Sign up|登録|注册|Зарегистрироваться
Tạo tài khoản|Create account|アカウント作成|创建账号|Создать аккаунт
Đổi mật khẩu|Change password|パスワード変更|修改密码|Смена пароля
Xóa tài khoản|Delete account|アカウント削除|删除账号|Удаление аккаунта
Lưu mật khẩu|Save password|パスワードを保存|保存密码|Сохранить пароль
Xóa vĩnh viễn|Delete permanently|完全に削除|永久删除|Удалить навсегда
Tên đăng nhập|Username|ユーザー名|用户名|Имя пользователя
Mật khẩu|Password|パスワード|密码|Пароль
Mật khẩu hiện tại|Current password|現在のパスワード|当前密码|Текущий пароль
Mật khẩu mới|New password|新しいパスワード|新密码|Новый пароль
Nhập lại mật khẩu|Repeat password|パスワード（確認）|确认密码|Повторите пароль
Chuyển dữ liệu đang có vào tài khoản này|Move existing data into this account|今のデータをこのアカウントに移す|将现有数据转入此账号|Перенести текущие данные в этот аккаунт
Ghi nhớ đăng nhập|Remember me|ログインを保持|记住登录|Запомнить меня
Chưa có tài khoản? Đăng ký|No account? Sign up|未登録の方はこちら|没有账号？注册|Нет аккаунта? Регистрация
Đã có tài khoản? Đăng nhập|Have an account? Log in|登録済みの方はログイン|已有账号？登录|Есть аккаунт? Войти
Dùng không cần tài khoản|Continue without an account|アカウントなしで使う|不用账号继续|Продолжить без аккаунта
Hủy|Cancel|キャンセル|取消|Отмена
Dữ liệu được đồng bộ qua Firebase giữa các máy đăng nhập cùng tài khoản.|Accounts live only in this browser and do not sync between devices.|アカウントはこのブラウザにのみ保存され、同期されません。|账号仅保存在此浏览器，不会跨设备同步。|Аккаунты хранятся только в этом браузере и не синхронизируются.
Sai tên đăng nhập hoặc mật khẩu.|Wrong username or password.|ユーザー名かパスワードが違います。|用户名或密码错误。|Неверное имя или пароль.
Tên đăng nhập cần ít nhất 3 ký tự.|Username needs at least 3 characters.|ユーザー名は3文字以上です。|用户名至少3个字符。|Имя: минимум 3 символа.
Tên đăng nhập đã tồn tại.|That username already exists.|そのユーザー名は使われています。|用户名已存在。|Такое имя уже есть.
Mật khẩu cần ít nhất 6 ký tự.|Password needs at least 6 characters.|パスワードは6文字以上です。|密码至少6个字符。|Пароль: минимум 6 символов.
Hai mật khẩu không khớp.|Passwords do not match.|パスワードが一致しません。|两次密码不一致。|Пароли не совпадают.
Mật khẩu hiện tại không đúng.|Current password is incorrect.|現在のパスワードが違います。|当前密码不正确。|Текущий пароль неверен.
Trình duyệt này không hỗ trợ đăng nhập. Hãy mở file bằng Chrome, Edge, Firefox hoặc Safari mới.|This browser does not support login. Open the file in a recent Chrome, Edge, Firefox or Safari.|このブラウザはログイン非対応です。最新のChrome、Edge、Firefox、Safariで開いてください。|此浏览器不支持登录，请用新版 Chrome、Edge、Firefox 或 Safari 打开。|Этот браузер не поддерживает вход. Откройте файл в новой версии Chrome, Edge, Firefox или Safari.
始めるとやる気が出てくる|Start, and motivation follows|始めるとやる気が出てくる|开始了就有动力|Начни — и придёт мотивация
今日 ·|Today ·|今日 ·|今天 ·|Сегодня ·
Lịch tháng|Monthly calendar|月間カレンダー|月历|Календарь
🎨 Giao diện ▾|🎨 Appearance ▾|🎨 表示 ▾|🎨 外观 ▾|🎨 Вид ▾
⋯ Khác ▾|⋯ More ▾|⋯ その他 ▾|⋯ 更多 ▾|⋯ Ещё ▾
Kiểu giao diện|Theme|テーマ|界面风格|Тема
🌊 Đại dương|🌊 Ocean|🌊 海|🌊 海洋|🌊 Океан
🌌 Thiên hà|🌌 Galaxy|🌌 銀河|🌌 银河|🌌 Галактика
🍸 Quán bar|🍸 Bar|🍸 バー|🍸 酒吧|🍸 Бар
Chế độ sáng / tối|Light / dark mode|ライト／ダーク|明暗模式|Светлый / тёмный режим
Đổi chế độ sáng / tối / tự động|Switch light / dark / auto|ライト／ダーク／自動を切替|切换浅色 / 深色 / 自动|Светлый / тёмный / авто
◐ Tự động|◐ Auto|◐ 自動|◐ 自动|◐ Авто
☀ Sáng|☀ Light|☀ ライト|☀ 浅色|☀ Светлый
☾ Tối|☾ Dark|☾ ダーク|☾ 深色|☾ Тёмный
Màu chủ đạo|Accent color|アクセントカラー|主题色|Основной цвет
Màu giao diện|Theme color|テーマカラー|界面颜色|Цвет темы
Chọn màu tùy ý|Pick a custom color|好きな色を選ぶ|选择自定义颜色|Выбрать свой цвет
Chọn màu giao diện tùy ý|Pick a custom theme color|好きなテーマ色を選ぶ|选择自定义主题色|Выбрать свой цвет темы
Cỡ chữ|Text size|文字サイズ|字体大小|Размер текста
Nhỏ|Small|小|小|Мелкий
Vừa|Medium|中|中|Средний
Lớn|Large|大|大|Крупный
Rất lớn|Extra large|特大|特大|Очень крупный
Hẹn giờ tập trung|Focus timer|集中タイマー|专注计时器|Таймер концентрации
Đổi thời lượng (5 / 15 / 25 / 45 phút)|Change length (5 / 15 / 25 / 45 min)|時間を変更（5／15／25／45分）|切换时长（5 / 15 / 25 / 45 分钟）|Длительность (5 / 15 / 25 / 45 мин)
Bắt đầu / tạm dừng|Start / pause|開始／一時停止|开始 / 暂停|Старт / пауза
Đặt lại|Reset|リセット|重置|Сброс
⬇ Download .json|⬇ Download .json|⬇ .jsonを保存|⬇ 下载 .json|⬇ Скачать .json
⬆ Upload .json|⬆ Upload .json|⬆ .jsonを読込|⬆ 上传 .json|⬆ Загрузить .json
Tải file sao lưu (.json)|Download backup (.json)|バックアップを保存（.json）|下载备份 (.json)|Скачать копию (.json)
Khôi phục từ file sao lưu|Restore from backup|バックアップから復元|从备份恢复|Восстановить из копии
🖨 In / lưu PDF|🖨 Print / save PDF|🖨 印刷／PDF保存|🖨 打印 / 存为 PDF|🖨 Печать / PDF
In lịch tháng / lưu thành PDF|Print the month / save as PDF|月を印刷／PDF保存|打印月历 / 存为 PDF|Печать месяца / PDF
⌨ Phím tắt & mẹo ( ? )|⌨ Shortcuts & tips ( ? )|⌨ ショートカットとヒント ( ? )|⌨ 快捷键与技巧 ( ? )|⌨ Клавиши и советы ( ? )
⌨ Phím tắt & mẹo|⌨ Shortcuts & tips|⌨ ショートカットとヒント|⌨ 快捷键与技巧|⌨ Клавиши и советы
Tìm kiếm, hoặc gõ ngày (25/12) để nhảy tới|Search, or type a date (25/12) to jump|検索、または日付（25/12）で移動|搜索，或输入日期（25/12）跳转|Поиск или дата (25/12) для перехода
Về hôm nay|Go to today|今日へ戻る|回到今天|К сегодняшнему дню
Đổi ngày đang chọn|Change selected day|選択日を移動|切换所选日期|Сменить выбранный день
Đổi tháng|Change month|月を移動|切换月份|Сменить месяц
Viết ghi chú cho ngày đang chọn|Write a note for the selected day|選択日のメモを書く|为所选日期写笔记|Заметка к выбранному дню
Mở bảng này|Open this panel|この画面を開く|打开此面板|Открыть это окно
Mẹo:|Tip:|ヒント：|提示：|Совет:
nhấp đúp tên việc để sửa · kéo việc thả vào ô ngày để chuyển · nhấp đúp hoặc chuột phải vào nhãn để đổi tên.|double-click a task to edit · drag a task onto a day to move it · double-click or right-click a label to rename.|タスクをダブルクリックで編集 · 日付へドラッグで移動 · ラベルをダブルクリックか右クリックで名前変更。|双击任务可编辑 · 将任务拖到日期格可移动 · 双击或右键标签可重命名。|двойной щелчок по задаче — правка · перетащите задачу на день · двойной или правый щелчок по метке — переименовать.
Đóng|Close|閉じる|关闭|Закрыть
Hoàn tác|Undo|元に戻す|撤销|Отменить
Các trang|Pages|ページ|页面|Страницы
📅 Lịch|📅 Calendar|📅 カレンダー|📅 日历|📅 Календарь
🔁 Thói quen|🔁 Habits|🔁 習慣|🔁 习惯|🔁 Привычки
🃏 Thẻ ghi nhớ|🃏 Flashcards|🃏 暗記カード|🃏 记忆卡片|🃏 Карточки
📓 Sổ ghi chép|📓 Notebook|📓 ノート|📓 笔记本|📓 Блокнот
💰 Chi tiêu|💰 Expenses|💰 家計簿|💰 记账|💰 Расходы
🎓 Học tập|🎓 Study|🎓 学習|🎓 学习|🎓 Учёба
Thói quen|Habits|習慣|习惯|Привычки
Nhạc nền theo chủ đề|Theme music|テーマ音楽|主题音乐|Музыка темы
Âm lượng nhạc nền|Music volume|音楽の音量|音乐音量|Громкость музыки
🎵 Đang phát|🎵 Playing|🎵 再生中|🎵 播放中|🎵 Играет
Âm thanh nút bấm|Button sounds|ボタン音|按钮音效|Звук кнопок
🔊 Bật|🔊 On|🔊 オン|🔊 开|🔊 Вкл
🔇 Tắt|🔇 Off|🔇 オフ|🔇 关|🔇 Выкл
📌 Ghim|📌 Pin|📌 固定|📌 置顶|📌 Закрепить
📌 Bỏ ghim|📌 Unpin|📌 固定解除|📌 取消置顶|📌 Открепить
• Mục|• Bullet|• 箇条書き|• 项目|• Пункт
☐ Việc|☐ To-do|☐ タスク|☐ 待办|☐ Дело
☑ Tích|☑ Check|☑ チェック|☑ 勾选|☑ Отметить
🕒 Giờ|🕒 Time|🕒 時刻|🕒 时间|🕒 Время
Không màu|No color|色なし|无颜色|Без цвета
{} từ · {} ký tự|{0} words · {1} characters|{0}語 · {1}文字|{0} 词 · {1} 字符|Слов: {0} · знаков: {1}
Lưu|Save|保存|保存|Сохранить
Tùy chỉnh mốc thời gian|Customize timer lengths|時間の設定を編集|自定义计时时长|Настроить интервалы
Đổi thời lượng ({} phút)|Change length ({0} min)|時間を変更（{0}分）|切换时长（{0} 分钟）|Длительность ({0} мин)
Nhập các mốc đếm ngược (phút), cách nhau bằng dấu phẩy:|Enter countdown lengths (minutes), separated by commas:|カウントダウンの分数をカンマ区切りで入力：|输入倒计时分钟数，用逗号分隔：|Введите минуты отсчёта через запятую:
Mốc chưa hợp lệ. Nhập số phút từ 1 đến 180.|Invalid value. Enter minutes from 1 to 180.|無効です。1～180の分数を入力してください。|无效。请输入 1 到 180 的分钟数。|Неверно. Введите от 1 до 180 минут.
Lịch|Calendar|カレンダー|日历|Календарь
Đại dương|Ocean|海|海洋|Океан
Thiên hà|Galaxy|銀河|银河|Галактика
Quán bar|Bar|バー|酒吧|Бар
Đổi biểu tượng|Change icon|アイコンを変更|更换图标|Сменить значок
🌱 Vườn thói quen|🌱 Habit garden|🌱 習慣の庭|🌱 习惯花园|🌱 Сад привычек
Làm càng nhiều thói quen trong ngày, mầm cây càng lớn.|The more habits you do in a day, the bigger the sprout.|1日にこなす習慣が多いほど、芽が大きく育ちます。|一天完成的习惯越多，幼苗长得越大。|Чем больше привычек за день, тем крупнее росток.
{}: {}/{} thói quen|{0}: {1}/{2} habits|{0}：習慣 {1}/{2}|{0}：习惯 {1}/{2}|{0}: привычки {1}/{2}
Thẻ ghi nhớ|Flashcards|暗記カード|记忆卡片|Карточки
Sổ ghi chép|Notebook|ノート|笔记本|Блокнот
Chi tiêu|Expenses|家計簿|记账|Расходы
Học tập|Study|学習|学习|Учёба
Tháng trước|Previous month|前の月|上个月|Предыдущий месяц
Tháng sau|Next month|次の月|下个月|Следующий месяц
Tìm ghi chú, việc… hoặc gõ ngày: 25/12  ( / )|Search notes, tasks… or a date: 25/12  ( / )|メモ・タスク検索、日付：25/12 ( / )|搜索笔记、任务… 或输入日期：25/12  ( / )|Поиск заметок, задач… или дата: 25/12  ( / )
Tìm kiếm hoặc đi tới ngày|Search or go to date|検索／日付へ移動|搜索或跳转到日期|Поиск или переход к дате
Chọn ngày để đi tới|Pick a date|日付を選ぶ|选择日期|Выбрать дату
Kiểu xem|View|表示形式|视图|Вид списка
Lưới|Grid|グリッド|网格|Сетка
Danh sách|List|リスト|列表|Список
Tuần|Week|週|周|Неделя
📊 Thống kê|📊 Statistics|📊 統計|📊 统计|📊 Статистика
Nhãn (bấm để lọc)|Labels (click to filter)|ラベル（クリックで絞込）|标签（点击筛选）|Метки (нажмите для фильтра)
Sắp tới|Upcoming|今後の予定|即将到来|Скоро
Thứ 2|Monday|月曜日|星期一|Понедельник
Thứ 3|Tuesday|火曜日|星期二|Вторник
Thứ 4|Wednesday|水曜日|星期三|Среда
Thứ 5|Thursday|木曜日|星期四|Четверг
Thứ 6|Friday|金曜日|星期五|Пятница
Thứ 7|Saturday|土曜日|星期六|Суббота
Chủ nhật|Sunday|日曜日|星期日|Воскресенье
T2|Mon|月|周一|Пн
T3|Tue|火|周二|Вт
T4|Wed|水|周三|Ср
T5|Thu|木|周四|Чт
T6|Fri|金|周五|Пт
T7|Sat|土|周六|Сб
CN|Sun|日|周日|Вс
Ghi chú trong ngày|Day notes|この日のメモ|当日笔记|Заметки дня
Auto save|Auto save|自動保存|自动保存|Автосохранение
Đã lưu|Saved|保存しました|已保存|Сохранено
Đang lưu…|Saving…|保存中…|保存中…|Сохранение…
↑ Lịch|↑ Calendar|↑ カレンダー|↑ 日历|↑ Календарь
Về lịch|Back to calendar|カレンダーへ|返回日历|Назад к календарю
⧉ Copy|⧉ Copy|⧉ コピー|⧉ 复制|⧉ Копировать
Sao chép tóm tắt ngày vào bộ nhớ tạm|Copy the day's summary|この日の概要をコピー|复制当日摘要|Копировать сводку дня
Note|Note|メモ|笔记|Заметка
Định dạng ghi chú|Note formatting|書式|笔记格式|Форматирование
In đậm (Ctrl+B)|Bold (Ctrl+B)|太字 (Ctrl+B)|加粗 (Ctrl+B)|Жирный (Ctrl+B)
In đậm|Bold|太字|加粗|Жирный
In nghiêng (Ctrl+I)|Italic (Ctrl+I)|斜体 (Ctrl+I)|斜体 (Ctrl+I)|Курсив (Ctrl+I)
In nghiêng|Italic|斜体|斜体|Курсив
Gạch chân (Ctrl+U)|Underline (Ctrl+U)|下線 (Ctrl+U)|下划线 (Ctrl+U)|Подчёркнутый (Ctrl+U)
Gạch chân|Underline|下線|下划线|Подчёркнутый
Gạch ngang|Strikethrough|取り消し線|删除线|Зачёркнутый
Màu chữ|Text color|文字色|文字颜色|Цвет текста
Tô nền (highlight)|Highlight|蛍光ペン|高亮|Выделение фона
Tô nền|Highlight|蛍光ペン|高亮|Выделение фона
Không tô nền|No highlight|蛍光なし|无高亮|Без выделения
Bỏ tô nền|Remove highlight|蛍光を消す|取消高亮|Убрать выделение
Màu tùy chọn|Custom color|カスタム色|自定义颜色|Свой цвет
Màu {}|Color {0}|色 {0}|颜色 {0}|Цвет {0}
Danh sách dấu chấm|Bulleted list|箇条書き|项目符号列表|Маркированный список
Danh sách đánh số|Numbered list|番号付きリスト|编号列表|Нумерованный список
Xóa định dạng|Clear formatting|書式を消去|清除格式|Очистить формат
Viết ghi chú cho ngày này...|Write a note for this day...|この日のメモを書く…|写下这一天的笔记…|Напишите заметку на этот день…
Nhãn của ngày|Day labels|日のラベル|日期标签|Метки дня
Gắn nhãn:|Labels:|ラベル：|添加标签：|Метки:
chưa có nhãn nào|no labels yet|ラベルなし|还没有标签|меток пока нет
Việc cần làm|To-do|やること|待办事项|Дела
Thêm công việc...|Add a task...|タスクを追加…|添加任务…|Добавить задачу…
Giờ (không bắt buộc)|Time (optional)|時刻（任意）|时间（可选）|Время (необязательно)
Giờ (không bắt buộc, có nhắc việc)|Time (optional, with reminder)|時刻（任意・通知あり）|时间（可选，带提醒）|Время (необязательно, с напоминанием)
Nhãn|Label|ラベル|标签|Метка
Lặp lại|Repeat|繰り返し|重复|Повтор
Không nhãn|No label|ラベルなし|无标签|Без метки
Không lặp|No repeat|繰り返しなし|不重复|Без повтора
Mỗi ngày|Daily|毎日|每天|Ежедневно
Thứ 2–6|Mon–Fri|平日|周一至周五|Пн–Пт
Mỗi tuần|Weekly|毎週|每周|Еженедельно
Mỗi tháng|Monthly|毎月|每月|Ежемесячно
Học|Study|勉強|学习|Учёба
Công việc|Work|仕事|工作|Работа
Sức khỏe|Health|健康|健康|Здоровье
Cá nhân|Personal|個人|个人|Личное
+ Nhãn|+ Label|＋ラベル|+ 标签|+ Метка
− Xóa nhãn|− Delete labels|− ラベル削除|− 删除标签|− Удалить метки
✓ Xong|✓ Done|✓ 完了|✓ 完成|✓ Готово
Bấm vào một nhãn để xóa|Click a label to delete it|削除するラベルをクリック|点击要删除的标签|Нажмите на метку, чтобы удалить
Bấm để xóa nhãn|Click to delete|クリックで削除|点击删除|Нажмите для удаления
Bấm: lọc · Nhấp đúp hoặc chuột phải: đổi tên|Click: filter · Double/right-click: rename|クリック：絞込 · ダブル／右クリック：名前変更|单击：筛选 · 双击或右键：重命名|Щелчок: фильтр · двойной/правый: переименовать
Xóa nhãn {}|Delete label {0}|ラベル「{0}」を削除|删除标签 {0}|Удалить метку {0}
Đã xóa nhãn “{}”|Deleted label “{0}”|ラベル「{0}」を削除しました|已删除标签“{0}”|Метка «{0}» удалена
Thêm|Add|追加|添加|Добавить
Dời việc chưa xong → mai|Move unfinished → tomorrow|未完了を明日へ →|未完成移至明天 →|Незавершённое → на завтра
Chuyển các việc chưa xong sang ngày mai|Move unfinished tasks to tomorrow|未完了タスクを明日へ移動|将未完成任务移至明天|Перенести незавершённое на завтра
Xóa nội dung ngày|Clear this day|この日を消去|清空当天内容|Очистить день
Đánh dấu hoàn thành|Mark as done|完了にする|标记完成|Отметить выполненным
Nhấp đúp để sửa|Double-click to edit|ダブルクリックで編集|双击编辑|Двойной щелчок — правка
Thêm việc con (checklist nhỏ)|Add subtask (mini checklist)|サブタスク追加|添加子任务（小清单）|Добавить подзадачу (мини-список)
Thêm việc con|Add subtask|サブタスク追加|添加子任务|Добавить подзадачу
Xóa việc con|Delete subtask|サブタスク削除|删除子任务|Удалить подзадачу
Việc con… (Enter để thêm, Esc để đóng)|Subtask… (Enter adds, Esc closes)|サブタスク…（Enterで追加、Escで閉じる）|子任务…（回车添加，Esc 关闭）|Подзадача… (Enter — добавить, Esc — закрыть)
Đánh dấu quan trọng|Mark important|重要にする|标为重要|Отметить как важное
Quan trọng|Important|重要|重要|Важно
Xóa chuỗi việc lặp|Delete repeating series|繰り返し予定を削除|删除重复任务|Удалить повторяющуюся серию
Xóa toàn bộ chuỗi lặp|Delete the whole series|すべての繰り返しを削除|删除整个重复系列|Удалить всю серию
Xóa công việc|Delete task|タスクを削除|删除任务|Удалить задачу
Xóa|Delete|削除|删除|Удалить
Chưa có công việc nào.|No tasks yet.|タスクはありません。|还没有任务。|Задач пока нет.
{}/{} công việc hoàn thành|{0}/{1} tasks done|{0}/{1}件完了|已完成 {0}/{1} 项任务|Выполнено задач: {0}/{1}
việc trong tháng|tasks this month|件（今月）|本月任务|задач за месяц
ngày liên tiếp|day streak|日連続|天连续达成|дней подряд
ngày khớp|matching days|日が一致|天匹配|дней найдено
{}/{} việc|{0}/{1} tasks|{0}/{1}件|{0}/{1} 项任务|Задачи: {0}/{1}
{}, có ghi chú|{0}, has note|{0}、メモあり|{0}，有笔记|{0}, есть заметка
{}, {}/{} việc hoàn thành|{0}, {1}/{2} tasks done|{0}、{1}/{2}件完了|{0}，已完成 {1}/{2} 项|{0}, выполнено {1}/{2}
Không có nội dung nào khớp trong tháng này.|Nothing matches in this month.|今月に一致する項目はありません。|本月没有匹配的内容。|В этом месяце совпадений нет.
Tuần {} – {}|Week {0} – {1}|週 {0} – {1}|周 {0} – {1}|Неделя {0} – {1}
📅 Đi tới|📅 Go to|📅 移動：|📅 前往|📅 Перейти:
Hôm nay|Today|今日|今天|Сегодня
Ngày mai|Tomorrow|明日|明天|Завтра
Còn {} ngày|{0} days left|あと{0}日|还有 {0} 天|Осталось дней: {0}
7 ngày gần nhất (phần màu = đã xong)|Last 7 days (colored = done)|直近7日間（色＝完了）|最近 7 天（彩色 = 已完成）|Последние 7 дней (цвет — выполнено)
Theo nhãn trong tháng này|By label this month|今月のラベル別|本月按标签统计|По меткам за месяц
Chưa có việc nào trong tháng.|No tasks this month.|今月のタスクはありません。|本月还没有任务。|В этом месяце задач нет.
今日はのんびり|Take it easy today|今日はのんびり|今天放松一下|Сегодня отдыхаем
まずは5分だけ！|Just 5 minutes first!|まずは5分だけ！|先做 5 分钟！|Для начала всего 5 минут!
いいね、その調子！|Nice, keep going!|いいね、その調子！|不错，继续保持！|Отлично, так держать!
はなまる！|Excellent!|はなまる！|太棒了！|Превосходно!
Hôm nay chưa có việc nào — nghỉ ngơi, hoặc thêm một việc nhỏ nhé.|No tasks today — rest, or add a small one.|今日はタスクなし。休むか、小さな予定を追加しよう。|今天没有任务，休息一下或加个小任务吧。|Задач нет — отдохните или добавьте небольшую.
Hôm nay có {} việc. Bắt đầu 5 phút thôi — làm rồi sẽ có động lực!|{0} tasks today. Just start for 5 minutes!|今日は{0}件。5分だけ始めよう！|今天有 {0} 项任务。先做 5 分钟吧！|Задач сегодня: {0}. Начните хотя бы с 5 минут!
Tốt lắm! Xong {}/{} việc rồi, cố thêm chút nữa.|Great! {0}/{1} done, a bit more.|{0}/{1}件完了。あと少し！|很好！已完成 {0}/{1}，再加把劲。|Отлично! Готово {0}/{1}, ещё немного.
Hoàn thành hết việc hôm nay rồi — giỏi quá! 💮|All done today — well done! 💮|今日の分は全部完了！💮|今天的任务全部完成，真棒！💮|На сегодня всё сделано — молодец! 💮
Biển lặng — hôm nay chưa có việc nào, thả mình trôi nhé.|Calm sea — no tasks today, just drift.|穏やかな海。今日はタスクなし。|海面平静，今天没有任务。|Море спокойно — задач нет.
Hôm nay có {} việc. Bơi thử 5 phút thôi — nhập cuộc rồi sẽ có động lực!|{0} tasks today. Swim for 5 minutes!|今日は{0}件。まず5分泳ごう！|今天有 {0} 项任务。先游 5 分钟！|Задач: {0}. Проплывите 5 минут!
Đang lướt sóng tốt! Xong {}/{} việc rồi, cố lên.|Riding the wave! {0}/{1} done.|いい波！{0}/{1}件完了。|乘风破浪！已完成 {0}/{1}。|Ловим волну! Готово {0}/{1}.
Cập bến rồi — xong hết việc hôm nay!|Docked — all done today!|到着！今日は全部完了！|靠岸啦，今天全部完成！|Причалили — всё сделано!
Trời đêm yên ắng — chưa có việc nào, nghỉ ngơi nhé.|Quiet night — no tasks, rest up.|静かな夜。ゆっくり休もう。|夜空宁静，没有任务，好好休息。|Тихая ночь — задач нет, отдыхайте.
Hôm nay có {} việc. Đếm ngược… cất cánh 5 phút thôi!|{0} tasks today. Lift off for 5 minutes!|今日は{0}件。5分だけ発進！|今天有 {0} 项任务。倒数起飞 5 分钟！|Задач: {0}. Старт на 5 минут!
Đang bay đúng quỹ đạo! Xong {}/{} việc rồi.|On orbit! {0}/{1} done.|順調に飛行中！{0}/{1}件完了。|轨道正确！已完成 {0}/{1}。|На орбите! Готово {0}/{1}.
Hạ cánh an toàn — xong hết việc hôm nay!|Safe landing — all done!|無事着陸！全部完了！|安全着陆，全部完成！|Мягкая посадка — всё сделано!
Quầy vắng — chưa có việc nào, nghỉ chút nhé.|Quiet bar — no tasks, take a break.|静かなバー。少し休もう。|吧台清静，没有任务，歇一会儿。|В баре тихо — задач нет.
Hôm nay có {} việc. Gọi ly đầu tiên: làm 5 phút thôi!|{0} tasks today. First round: 5 minutes!|今日は{0}件。まず5分！|今天有 {0} 项任务。第一杯：做 5 分钟！|Задач: {0}. Первый раунд: 5 минут!
Đang vào guồng! Xong {}/{} việc rồi, thêm một ly nữa nào.|In the groove! {0}/{1} done.|調子が出てきた！{0}/{1}件完了。|渐入佳境！已完成 {0}/{1}。|Вошли в ритм! Готово {0}/{1}.
Cạn ly! Xong hết việc hôm nay rồi.|Cheers! All done today.|乾杯！全部完了！|干杯！今天全部完成。|Ваше здоровье! Всё сделано.
Thói quen mới, ví dụ: Học từ vựng 10 phút|New habit, e.g. 10 min of vocabulary|新しい習慣（例：単語10分）|新习惯，例如：背单词 10 分钟|Новая привычка: например, 10 минут слов
Tên thói quen|Habit name|習慣の名前|习惯名称|Название привычки
Biểu tượng|Icon|アイコン|图标|Значок
Hôm nay: {}/{} thói quen|Today: {0}/{1} habits|今日：{0}/{1}|今天：{0}/{1} 个习惯|Сегодня: {0}/{1} привычек
🔥 {} ngày liên tiếp · {}/30 ngày qua|🔥 {0}-day streak · {1}/30 days|🔥 {0}日連続 · 30日中{1}日|🔥 连续 {0} 天 · 近30天 {1} 天|🔥 подряд: {0} · за 30 дней: {1}
{} ngày {}|{0} on {1}|{0} {1}|{0}：{1}|{0}: {1}
Xóa thói quen|Delete habit|習慣を削除|删除习惯|Удалить привычку
Chưa có thói quen nào. Hãy bắt đầu bằng một việc thật nhỏ, ví dụ “Học 10 phút”.|No habits yet. Start small, e.g. “Study 10 minutes”.|習慣はまだありません。「10分勉強」など小さく始めよう。|还没有习惯。从很小的事开始，例如“学习 10 分钟”。|Привычек пока нет. Начните с малого: «10 минут учёбы».
Bộ thẻ|Deck|デッキ|卡组|Колода
Bộ thẻ (vd: Từ vựng N3)|Deck (e.g. N3 vocabulary)|デッキ（例：N3単語）|卡组（如：N3 词汇）|Колода (напр.: слова N3)
Tất cả bộ thẻ|All decks|すべてのデッキ|全部卡组|Все колоды
Ôn tập|Review|復習|复习|Повторить
Dừng ôn|Stop|中止|停止|Стоп
Mặt trước (từ / câu hỏi)|Front (word / question)|表（単語／問題）|正面（单词 / 问题）|Лицо (слово / вопрос)
Mặt sau (đáp án)|Back (answer)|裏（答え）|背面（答案）|Оборот (ответ)
Mặt trước|Front|表|正面|Лицо
Mặt sau|Back|裏|背面|Оборот
Thêm thẻ|Add card|カード追加|添加卡片|Добавить карточку
{} thẻ cần ôn hôm nay · {} thẻ|{0} due today · {1} cards|今日の復習 {0}枚 · 全{1}枚|今日待复习 {0} · 共 {1} 张|На сегодня: {0} · всего: {1}
Còn {} thẻ · {}|{0} left · {1}|残り{0}枚 · {1}|剩余 {0} 张 · {1}|Осталось: {0} · {1}
Quên|Again|忘れた|忘记|Забыл
Khó|Hard|難しい|困难|Трудно
Tốt|Good|普通|良好|Хорошо
Dễ|Easy|簡単|简单|Легко
Hiện đáp án|Show answer|答えを見る|显示答案|Показать ответ
Cần ôn|Due|要復習|待复习|Пора повторить
Ôn {}|Review {0}|復習 {0}|{0} 复习|Повтор {0}
Xóa thẻ|Delete card|カード削除|删除卡片|Удалить карточку
Chưa có thẻ nào. Thêm thẻ đầu tiên ở phía trên.|No cards yet. Add your first above.|カードがありません。上から追加してください。|还没有卡片，请在上方添加。|Карточек нет. Добавьте первую выше.
Tìm trong sổ…|Search notebook…|ノート内検索…|在笔记本中搜索…|Поиск в блокноте…
Tìm ghi chép|Search notes|ノート検索|搜索笔记|Поиск заметок
Ghi chép mới|New note|新規ノート|新建笔记|Новая заметка
Tiêu đề|Title|タイトル|标题|Заголовок
Viết ghi chép ở đây…|Write here…|ここに入力…|在这里书写…|Пишите здесь…
Nội dung|Content|本文|正文|Текст
Xóa ghi chép|Delete note|ノート削除|删除笔记|Удалить заметку
Chưa đặt tiêu đề|Untitled|無題|无标题|Без названия
Chưa có ghi chép nào.|No notes yet.|ノートはありません。|还没有笔记。|Заметок пока нет.
Sửa lần cuối {}|Last edited {0}|最終更新 {0}|最后编辑 {0}|Изменено {0}
Chọn một ghi chép hoặc bấm ＋ để tạo mới.|Select a note or press ＋.|ノートを選ぶか＋で作成。|选择笔记，或点 ＋ 新建。|Выберите заметку или нажмите ＋.
Tháng {}/{}|Month {0}/{1}|{1}年{0}月|{1}年{0}月|{0}.{1}
Loại|Type|種類|类型|Тип
Chi|Expense|支出|支出|Расход
Thu|Income|収入|收入|Доход
Còn lại|Balance|残高|结余|Остаток
Số tiền: 50k, 1,5tr, 150000|Amount: 50k, 1,5tr, 150000|金額：50k、1,5tr、150000|金额：50k、1,5tr、150000|Сумма: 50k, 1,5tr, 150000
Số tiền|Amount|金額|金额|Сумма
Danh mục|Category|カテゴリ|类别|Категория
Ghi chú|Note|メモ|备注|Примечание
Ngày|Date|日付|日期|Дата
🍜 Ăn uống|🍜 Food|🍜 食費|🍜 餐饮|🍜 Еда
🚌 Đi lại|🚌 Transport|🚌 交通費|🚌 交通|🚌 Транспорт
📚 Học tập|📚 Education|📚 学習|📚 学习|📚 Учёба
🛍 Mua sắm|🛍 Shopping|🛍 買い物|🛍 购物|🛍 Покупки
🎮 Giải trí|🎮 Fun|🎮 娯楽|🎮 娱乐|🎮 Развлечения
💊 Sức khỏe|💊 Health|💊 医療|💊 医疗|💊 Здоровье
📦 Khác|📦 Other|📦 その他|📦 其他|📦 Прочее
💰 Thu nhập|💰 Income|💰 収入|💰 收入|💰 Доход
{} · {}|{0} · {1}|{0} · {1}|{0} · {1}|{0} · {1}
Xóa giao dịch|Delete entry|記録を削除|删除记录|Удалить запись
Chưa có giao dịch trong tháng này.|No entries this month.|今月の記録はありません。|本月还没有记录。|В этом месяце записей нет.
Môn học / kỹ năng, ví dụ: Nhật ngữ N3|Subject / skill, e.g. Japanese N3|科目・スキル（例：日本語N3）|科目 / 技能，如：日语 N3|Предмет / навык, напр.: японский N3
Tên môn|Subject name|科目名|科目名称|Название предмета
Ngày thi / hạn chót (không bắt buộc)|Exam date / deadline (optional)|試験日／締切（任意）|考试日期 / 截止日（可选）|Дата экзамена / срок (необязательно)
Ngày thi|Exam date|試験日|考试日期|Дата экзамена
Giờ/tuần|Hrs/week|時間/週|小时/周|Часов/нед.
Mục tiêu số giờ học mỗi tuần|Weekly study hour goal|週の学習目標時間|每周学习目标小时|Цель: часов учёбы в неделю
Mục tiêu giờ mỗi tuần|Weekly hour goal|週の目標時間|每周目标小时|Недельная цель в часах
Thêm môn|Add subject|科目追加|添加科目|Добавить предмет
Đã qua hạn|Past due|期限切れ|已过期|Срок прошёл
Hôm nay!|Today!|今日！|就是今天！|Сегодня!
Tuần này: {} · Tổng: {}|This week: {0} · Total: {1}|今週：{0} · 合計：{1}|本周：{0} · 总计：{1}|За неделю: {0} · всего: {1}
{} / {} giờ|{0} / {1} h|{0} / {1}時間|{0} / {1} 小时|{0} / {1} ч
{} giờ {} phút|{0} h {1} min|{0}時間{1}分|{0} 小时 {1} 分钟|{0} ч {1} мин
{} giờ|{0} h|{0}時間|{0} 小时|{0} ч
{} phút|{0} min|{0}分|{0} 分钟|{0} мин
Bớt 15 phút hôm nay|Remove 15 min today|今日の15分を減らす|今天减 15 分钟|Убрать 15 минут за сегодня
Bài tập / việc cần học…|Homework / topic…|課題・学習内容…|作业 / 学习内容…|Задание / тема…
Bài tập|Homework|課題|作业|Задание
Hạn|Due date|期限|截止日期|Срок
Xóa bài tập|Delete homework|課題を削除|删除作业|Удалить задание
Xóa môn|Delete subject|科目を削除|删除科目|Удалить предмет
Chưa có môn học nào. Thêm môn đầu tiên ở phía trên, rồi ghi giờ học mỗi ngày.|No subjects yet. Add one above and log study time daily.|科目がありません。上で追加して毎日記録しよう。|还没有科目。请在上方添加，并每天记录学习时间。|Предметов нет. Добавьте выше и отмечайте время учёбы.
Không thể lưu dữ liệu (bộ nhớ trình duyệt bị chặn hoặc đã đầy).|Couldn't save (browser storage blocked or full).|保存できません（ストレージが無効か満杯）。|无法保存（浏览器存储被阻止或已满）。|Не удалось сохранить (хранилище заблокировано или заполнено).
Đã xóa chuỗi việc lặp|Repeating series deleted|繰り返し予定を削除しました|已删除重复任务|Серия удалена
Đã xóa công việc|Task deleted|タスクを削除しました|任务已删除|Задача удалена
Không có việc riêng nào chưa xong để dời.|No unfinished one-off tasks to move.|移動する未完了タスクはありません。|没有可移动的未完成任务。|Нет незавершённых задач для переноса.
Đã dời {} việc sang ngày mai|Moved {0} tasks to tomorrow|{0}件を明日へ移動しました|已将 {0} 项任务移至明天|Перенесено на завтра: {0}
Đã xóa nội dung ngày|Day cleared|この日を消去しました|已清空当天内容|День очищен
Đã khôi phục dữ liệu|Data restored|データを復元しました|数据已恢复|Данные восстановлены
Tĩnh lặng|Serene|静けさ|宁静|Безмятежность
Trong trẻo|Crystal clear|透明感|清澈|Чистота
Tập trung|Focus|集中|专注|Фокус
Vui tươi|Cheerful|陽気|欢快|Веселье
Mơ mộng|Dreamy|夢見心地|梦幻|Мечтательность
Tinh nghịch|Playful|いたずら心|俏皮|Озорство
Bình yên|Peaceful|安らぎ|安详|Покой
Hoài niệm|Nostalgic|懐かしさ|怀旧|Ностальгия
Khoáng đạt|Boundless|のびやか|辽阔|Простор
Huyền bí|Mysterious|神秘|神秘|Тайна
Cô đơn dịu dàng|Gentle solitude|やさしい孤独|温柔的孤独|Нежное одиночество
Hy vọng|Hope|希望|希望|Надежда
Lãng đãng|Drifting|ほろ酔い|慵懒|Нега
Trầm buồn|Melancholy|哀愁|忧郁|Меланхолия
Phấn khích|Excited|高揚感|兴奋|Восторг
Rộn ràng|Festive|にぎやか|热闹|Праздник
Ấm áp|Cozy|ぬくもり|温暖|Уют
Thiêng liêng|Sacred|神聖|神圣|Благоговение
Âm lượng hiệu ứng|Effects volume|効果音の音量|音效音量|Громкость эффектов
▦ Tạo bảng|▦ Insert table|▦ 表を作成|▦ 插入表格|▦ Таблица
Hàng|Rows|行|行|Строки
Cột|Columns|列|列|Столбцы
Chèn|Insert|挿入|插入|Вставить
＋ Hàng|＋ Row|＋ 行|＋ 行|＋ Строка
＋ Cột|＋ Column|＋ 列|＋ 列|＋ Столбец
－ Hàng|－ Row|－ 行|－ 行|－ Строка
－ Cột|－ Column|－ 列|－ 列|－ Столбец
Xóa bảng|Delete table|表を削除|删除表格|Удалить таблицу
Công cụ|Tools|ツール|工具|Инструменты
🧰 Công cụ|🧰 Tools|🧰 ツール|🧰 工具|🧰 Инструменты
Nhập từ khóa cần tìm…|Type what to search for…|検索キーワードを入力…|输入搜索关键词…|Что найти…
Từ khóa tìm kiếm|Search keywords|検索キーワード|搜索关键词|Поисковый запрос
Khác|Other|その他|其他|Другое
Phiêu lưu|Adventure|冒険|冒险|Приключение
Thử thách|Challenge|挑戦|挑战|Испытание
Chiến thắng|Victory|勝利|胜利|Победа
Tết|Lunar New Year|旧正月|春节|Лунный Новый год
Sum vầy|Reunion|団らん|团圆|Воссоединение
Du xuân|Spring outing|春の散歩|游春|Весенняя прогулка
Giao thừa|New Year’s Eve|年越し|除夕|Канун Нового года
✨ Giản lược hiệu ứng: Tắt|✨ Reduce effects: Off|✨ 効果を減らす：オフ|✨ 简化特效：关|✨ Меньше эффектов: выкл.
✨ Giản lược hiệu ứng: Bật|✨ Reduce effects: On|✨ 効果を減らす：オン|✨ 简化特效：开|✨ Меньше эффектов: вкл.
File sao lưu không hợp lệ.|Invalid backup file.|無効なバックアップです。|备份文件无效。|Неверный файл копии.
Đã sao chép tóm tắt ngày.|Summary copied.|コピーしました。|摘要已复制。|Сводка скопирована.
Không thể sao chép (trình duyệt chặn).|Couldn't copy (blocked by browser).|コピーできません。|无法复制（浏览器阻止）。|Не удалось скопировать.
🎉 Xong {} phút tập trung! Nghỉ một chút nhé.|🎉 {0} focus minutes done! Take a break.|🎉 {0}分集中完了！休憩しよう。|🎉 专注 {0} 分钟完成！休息一下吧。|🎉 {0} мин концентрации позади! Отдохните.
Đã chuyển “{}” sang {}|Moved “{0}” to {1}|「{0}」を{1}へ移動しました|已将“{0}”移至 {1}|«{0}» перенесено на {1}
🎉 Xong lượt ôn hôm nay!|🎉 Review done!|🎉 復習完了！|🎉 复习完成！|🎉 Повторение окончено!
Cần nhập cả mặt trước và mặt sau.|Enter both front and back.|表と裏を入力してください。|请填写正面和背面。|Заполните обе стороны.
Số tiền chưa hợp lệ, ví dụ: 50k, 1,5tr hoặc 150000.|Invalid amount, e.g. 50k, 1,5tr or 150000.|金額が無効です（例：50k、150000）。|金额无效，例如：50k、1,5tr 或 150000。|Неверная сумма, напр.: 50k, 1,5tr или 150000.
Đã xóa {}|Deleted {0}|{0}を削除しました|已删除{0}|Удалено: {0}
thói quen|habit|習慣|习惯|привычка
thẻ|card|カード|卡片|карточка
ghi chép|note|ノート|笔记|заметка
giao dịch|entry|記録|记录|запись
môn học|subject|科目|科目|предмет
↻ {}|↻ {0}|↻ {0}|↻ {0}|↻ {0}
Tên nhãn mới:|New label name:|新しいラベル名：|新标签名称：|Название новой метки:
Đổi tên nhãn:|Rename label:|ラベル名の変更：|重命名标签：|Новое название метки:
Giáng sinh|Christmas|クリスマス|圣诞节|Рождество
Đêm đông yên bình — chưa có việc nào, sưởi ấm nghỉ ngơi nhé.|Calm winter night — no tasks, stay warm.|静かな冬の夜。タスクなし、温まって休もう。|宁静的冬夜，没有任务，暖暖休息吧。|Тихий зимний вечер — задач нет, грейтесь.
Hôm nay có {} việc. Kéo xe trượt tuyết 5 phút thôi!|{0} tasks today. Pull the sleigh for 5 minutes!|今日は{0}件。まず5分そりを引こう！|今天有 {0} 项任务。先拉 5 分钟雪橇！|Задач: {0}. Тяните сани 5 минут!
Xe đang lướt êm! Xong {}/{} việc rồi.|Sleigh is gliding! {0}/{1} done.|そりは快走中！{0}/{1}件完了。|雪橇滑得正顺！已完成 {0}/{1}。|Сани летят! Готово {0}/{1}.
Quà đã trao đủ — xong hết việc hôm nay!|All gifts delivered — done for today!|プレゼント配達完了！今日は全部完了！|礼物送完啦，今天全部完成！|Все подарки доставлены — всё сделано!
Hết giờ!|Time is up!|時間です！|时间到！|Время вышло!
Tắt báo thức|Stop alarm|アラームを止める|关闭闹钟|Выключить будильник
Chèn link|Insert link|リンクを挿入|插入链接|Вставить ссылку
🔗 Chèn link|🔗 Insert link|🔗 リンクを挿入|🔗 插入链接|🔗 Вставить ссылку
Chèn ảnh|Insert image|画像を挿入|插入图片|Вставить изображение
Địa chỉ link|Link address|リンクのURL|链接地址|Адрес ссылки
Chữ hiển thị (không bắt buộc)|Display text (optional)|表示テキスト（任意）|显示文字（可选）|Текст ссылки (необязательно)
Link chưa hợp lệ.|Invalid link.|無効なリンクです。|链接无效。|Неверная ссылка.
Chèn|Insert|挿入|插入|Вставить
↗ Mở link|↗ Open link|↗ リンクを開く|↗ 打开链接|↗ Открыть ссылку
Gỡ link|Remove link|リンク解除|移除链接|Убрать ссылку
Xóa ảnh|Delete image|画像を削除|删除图片|Удалить изображение
Không đọc được ảnh này.|Could not read this image.|この画像を読み込めません。|无法读取此图片。|Не удалось прочитать изображение.
Không tìm thấy kết quả.|No results.|結果がありません。|未找到结果。|Ничего не найдено.
[Ảnh]|[Image]|[画像]|[图片]|[Изображение]
Nhắc việc|Task reminder|リマインダー|任务提醒|Напоминание
Việc hôm nay|Today’s tasks|今日のタスク|今日任务|Задачи на сегодня
Thói quen hôm nay|Today’s habits|今日の習慣|今日习惯|Привычки на сегодня
Thẻ cần ôn|Cards due|復習するカード|待复习卡片|Карточки к повторению
Tổng số thẻ: {}|Total cards: {}|カード総数: {}|卡片总数: {}|Всего карточек: {}
Chi tháng này|Spent this month|今月の支出|本月支出|Расходы за месяц
Thu: {}|Income: {}|収入: {}|收入: {}|Доход: {}
Còn lại: {}|Balance: {}|残高: {}|结余: {}|Остаток: {}
Học tuần này|Study this week|今週の学習|本周学习|Учёба за неделю
Bài chưa xong: {}|Open assignments: {}|未完了の課題: {}|未完成作业: {}|Незавершённые задания: {}
Ghi chép gần đây|Recent notes|最近のノート|最近笔记|Недавние заметки
Chưa có ghi chép.|No notes yet.|ノートはまだありません。|暂无笔记。|Заметок пока нет.
Tổng quan|Overview|概要|总览|Обзор
Chào buổi sáng!|Good morning!|おはようございます！|早上好！|Доброе утро!
Chào buổi chiều!|Good afternoon!|こんにちは！|下午好！|Добрый день!
Chào buổi tối!|Good evening!|こんばんは！|晚上好！|Добрый вечер!
Nhiệm vụ|Tasks|タスク|任务|Задачи
Tuyệt vời! Hôm nay bạn đã hoàn thành hết.|Awesome! You finished everything today.|すごい！今日は全部完了です。|太棒了！今天全部完成。|Отлично! На сегодня всё сделано.
Giỏi lắm, tiếp tục nhé!|Nice work, keep going!|いい調子、続けよう！|做得好，继续！|Молодец, продолжайте!
Mình cùng bắt đầu nào!|Let’s get started!|一緒に始めよう！|一起开始吧！|Давайте начнём!
Chăm mầm cây mỗi ngày nhé!|Water your sprouts every day!|毎日芽を育てよう！|每天照顾小芽吧！|Ухаживайте за ростками каждый день!
Lật thẻ cùng mình nào!|Flip some cards with me!|一緒にカードをめくろう！|一起翻卡片吧！|Полистаем карточки!
Ghi lại điều hay ho nhé!|Write down something fun!|楽しいことを書こう！|记下有趣的事吧！|Запишите что-нибудь интересное!
Heo đất đang chờ bạn đó!|Your piggy bank is waiting!|貯金箱が待ってるよ！|小猪存钱罐在等你！|Копилка ждёт вас!
Học một chút, giỏi thêm một chút!|Learn a little, grow a little!|少し学んで、少し成長！|学一点，进步一点！|Учись понемногу, расти понемногу!
Chào bạn đồng hành|Say hi to your buddy|相棒にあいさつ|跟伙伴打招呼|Поздороваться с другом
Bản đồ thói quen {}|Habit map {}|習慣マップ {}|习惯热力图 {}|Карта привычек {}
Ít|Less|少|少|Меньше
Nhiều|More|多|多|Больше
Báo cáo|Report|レポート|报告|Отчёт
Báo cáo kết quả tháng|Monthly report|月間レポート|月度报告|Отчёт за месяц
Cùng xem tháng này bạn đã làm được gì nhé!|Let’s see what you did this month!|今月の成果を見よう！|看看这个月的成果吧！|Посмотрим, что сделано за месяц!
Nhiệm vụ đã xong|Tasks done|完了タスク|完成任务|Выполнено задач
Tỷ lệ thói quen|Habit rate|習慣の達成率|习惯完成率|Выполнение привычек
Giờ học|Study time|学習時間|学习时间|Время учёбы
Nhiệm vụ theo ngày|Tasks by day|日別タスク|每日任务|Задачи по дням
Ngày năng suất nhất: {}|Most productive day: {}|最も生産的な日: {}|效率最高的一天: {}|Самый продуктивный день: {}
Chưa có dữ liệu.|No data yet.|データはまだありません。|暂无数据。|Данных пока нет.
Công việc hôm nay|Today’s work|今日の仕事|今日工作|Дела на сегодня
việc chưa xong|unfinished tasks|未完了のタスク|项未完成|незавершённых задач
Đã xong hết việc hôm nay.|All done for today.|今日の分は完了です。|今日任务已完成。|На сегодня всё сделано.
Chưa có việc nào.|No tasks yet.|タスクはまだありません。|暂无任务。|Задач пока нет.
Tiến độ nhiệm vụ|Task progress|タスクの進捗|任务进度|Прогресс задач
Đã xong: {}|Done: {}|完了: {}|已完成: {}|Выполнено: {}
Lịch trình sắp tới|Coming up|今後の予定|即将到来|Ближайшие планы
Không có lịch trong 7 ngày tới.|Nothing in the next 7 days.|今後7日間の予定はありません。|未来7天没有安排。|На 7 дней планов нет.
Theo dõi thói quen|Habit tracker|習慣トラッカー|习惯追踪|Трекер привычек
Thời gian học tập|Study time|学習時間|学习时间|Время учёбы
Tuần này|This week|今週|本周|На этой неделе
Thẻ cần ôn: {}|Cards due: {}|復習するカード: {}|待复习卡片: {}|Карточек к повторению: {}
Thu chi tháng này|This month’s money|今月の収支|本月收支|Финансы за месяц
Mục tiêu học trong tuần|Weekly study goals|今週の学習目標|本周学习目标|Цели учёбы на неделю
Đặt số giờ mỗi tuần cho môn học để theo dõi.|Set weekly hours on a subject to track it.|科目に週の目標時間を設定してください。|为科目设置每周时数即可追踪。|Задайте часы в неделю для предмета.
Hoạt động gần đây|Recent activity|最近の活動|最近动态|Недавняя активность
Chưa có hoạt động nào.|No activity yet.|活動はまだありません。|暂无动态。|Активности пока нет.
🐞 Báo lỗi|🐞 Report a bug|🐞 不具合を報告|🐞 反馈问题|🐞 Сообщить об ошибке
[YARUKI] Báo lỗi|[YARUKI] Bug report|[YARUKI] 不具合の報告|[YARUKI] 问题反馈|[YARUKI] Сообщение об ошибке
Mô tả lỗi:|Describe the problem:|問題の内容：|问题描述：|Описание проблемы:
(Đính kèm ảnh chụp màn hình vào email này nếu có)|(Attach screenshots to this email if you have any)|（スクリーンショットがあれば添付してください）|（如有截图，请添加到邮件附件）|(Приложите скриншоты к письму, если есть)
Báo lỗi|Report a bug|不具合の報告|反馈问题|Сообщить об ошибке
Điền biểu mẫu để soạn email báo lỗi gửi cho người phát triển.|Fill in the form to draft a bug report email to the developer.|フォームに入力すると、開発者宛ての不具合報告メールを作成します。|填写表单，生成发给开发者的问题反馈邮件。|Заполните форму, чтобы составить письмо разработчику об ошибке.
Tên của bạn|Your name|お名前|您的姓名|Ваше имя
Email của bạn|Your email|メールアドレス|您的邮箱|Ваш email
Mô tả lỗi|Description|問題の内容|问题描述|Описание ошибки
Bạn gặp lỗi gì, khi đang làm gì?|What went wrong, and what were you doing?|何が起きましたか？何をしていましたか？|出现了什么问题？当时在做什么？|Что пошло не так и что вы делали?
Soạn email ↗|Write email ↗|メールを作成 ↗|撰写邮件 ↗|Составить письмо ↗
Biểu mẫu sẽ mở ứng dụng email trên thiết bị của bạn. Nếu có ảnh chụp lỗi, hãy đính kèm trong email trước khi gửi.|This opens the email app on your device. If you have screenshots, attach them to the email before sending.|端末のメールアプリが開きます。スクリーンショットがある場合は、送信前に添付してください。|将打开您设备上的邮件应用。如有截图，请在发送前添加到附件。|Откроется почтовое приложение. Если есть скриншоты, приложите их к письму перед отправкой.
Tên:|Name:|名前：|姓名：|Имя:
Thông báo|Announcements|お知らせ|公告|Объявления
📢 Bảng thông báo|📢 Announcement board|📢 お知らせ掲示板|📢 公告栏|📢 Доска объявлений
Bảng thông báo|Announcement board|お知らせ掲示板|公告栏|Доска объявлений
Đăng nhập để xem thông báo.|Log in to see announcements.|お知らせを見るにはログインしてください。|登录后查看公告。|Войдите, чтобы видеть объявления.
Tiêu đề thông báo|Announcement title|お知らせの件名|公告标题|Заголовок объявления
Nội dung thông báo|Announcement text|お知らせの本文|公告内容|Текст объявления
Nội dung thông báo…|Write the announcement…|お知らせを入力…|输入公告内容…|Введите текст объявления…
Đăng thông báo|Publish announcement|お知らせを投稿|发布公告|Опубликовать
Đăng nhập / Đăng ký|Log in / Sign up|ログイン / 登録|登录 / 注册|Войти / Регистрация
Chưa có thông báo nào.|No announcements yet.|お知らせはまだありません。|暂无公告。|Объявлений пока нет.
Không tải được thông báo. Kiểm tra mạng và Firestore Rules.|Couldn’t load announcements. Check your connection and Firestore Rules.|お知らせを読み込めません。接続と Firestore のルールを確認してください。|无法加载公告，请检查网络和 Firestore 规则。|Не удалось загрузить объявления. Проверьте сеть и правила Firestore.
Chưa đăng được, hãy thử lại.|Couldn’t publish. Try again.|投稿できませんでした。もう一度お試しください。|发布失败，请重试。|Не опубликовано. Повторите.
Nội dung quá lớn, hãy bớt ảnh.|Too large. Remove some images.|内容が大きすぎます。画像を減らしてください。|内容过大，请减少图片。|Слишком большой объём. Уберите часть фото.
Xóa thông báo này?|Delete this announcement?|このお知らせを削除しますか？|删除这条公告？|Удалить это объявление?
☁️ Có dữ liệu mới, sẽ cập nhật khi bạn gõ xong|☁️ New data, will update when you finish typing|☁️ 新しいデータは入力後に反映します|☁️ 有新数据，输入完成后更新|☁️ Есть новые данные, обновим после ввода
☁️ Đang đồng bộ…|☁️ Syncing…|☁️ 同期中…|☁️ 同步中…|☁️ Синхронизация…
✅ Đã đồng bộ|✅ Synced|✅ 同期済み|✅ 已同步|✅ Синхронизировано
⚠️ Firestore từ chối: kiểm tra Rules|⚠️ Firestore refused: check Rules|⚠️ Firestore が拒否しました: Rules を確認|⚠️ Firestore 拒绝访问：请检查 Rules|⚠️ Отказ Firestore: проверьте Rules
⚠️ Chưa đồng bộ được, sẽ thử lại|⚠️ Not synced yet, will retry|⚠️ 未同期、再試行します|⚠️ 尚未同步，将重试|⚠️ Не синхронизировано, повторим
☁️ Đang kết nối…|☁️ Connecting…|☁️ 接続中…|☁️ 连接中…|☁️ Подключение…
⚠️ Không tải được dữ liệu|⚠️ Could not load data|⚠️ データを読み込めません|⚠️ 无法加载数据|⚠️ Не удалось загрузить данные
⚠️ Mất kết nối đồng bộ|⚠️ Sync connection lost|⚠️ 同期の接続が切れました|⚠️ 同步连接中断|⚠️ Связь синхронизации потеряна
📴 Ngoại tuyến|📴 Offline|📴 オフライン|📴 离线|📴 Не в сети
⚠️ Hãy đăng nhập lại để đồng bộ|⚠️ Sign in again to sync|⚠️ 同期するには再ログインしてください|⚠️ 请重新登录以同步|⚠️ Войдите снова для синхронизации
Email này đã có tài khoản.|This email already has an account.|このメールは登録済みです。|该邮箱已注册。|Этот email уже зарегистрирован.
Email không hợp lệ.|Invalid email.|メールアドレスが無効です。|邮箱无效。|Неверный email.
Sai email hoặc mật khẩu.|Wrong email or password.|メールまたはパスワードが違います。|邮箱或密码错误。|Неверный email или пароль.
Sai mật khẩu.|Wrong password.|パスワードが違います。|密码错误。|Неверный пароль.
Mật khẩu quá yếu.|Password is too weak.|パスワードが弱すぎます。|密码强度太低。|Слишком слабый пароль.
Thử quá nhiều lần, hãy đợi một lát.|Too many attempts, please wait a moment.|試行回数が多すぎます。少しお待ちください。|尝试次数过多，请稍候。|Слишком много попыток, подождите.
Không có kết nối mạng.|No network connection.|ネットワークに接続できません。|没有网络连接。|Нет подключения к сети.
Chưa bật Email/Password trong Firebase Console.|Email/Password is not enabled in Firebase Console.|Firebase Console で Email/Password が無効です。|Firebase Console 中未启用 Email/Password。|Email/Password не включён в Firebase Console.
Không tải được Firebase. Hãy kiểm tra mạng rồi tải lại trang.|Could not load Firebase. Check your connection and reload.|Firebase を読み込めません。接続を確認して再読み込みしてください。|无法加载 Firebase。请检查网络后刷新。|Не удалось загрузить Firebase. Проверьте сеть и обновите страницу.
Còn thay đổi chưa đồng bộ. Vẫn đăng xuất? (Bản trên máy này được giữ lại.)|Some changes are not synced. Sign out anyway? (The copy on this device is kept.)|未同期の変更があります。ログアウトしますか？（この端末のデータは残ります）|有未同步的更改。仍要退出吗？（本机数据会保留）|Есть несинхронизированные изменения. Всё равно выйти? (Копия на устройстве сохранится.)
Không thực hiện được ({}).|Something went wrong ({}).|実行できませんでした（{}）。|操作失败（{}）。|Не удалось выполнить ({}).
Nhập email trước rồi bấm lại.|Enter your email first, then try again.|先にメールを入力してください。|请先输入邮箱再点击。|Сначала введите email.
Nếu email đã đăng ký, thư đặt lại mật khẩu sẽ được gửi.|If the email is registered, a reset message will be sent.|登録済みの場合、再設定メールを送ります。|如果邮箱已注册，将发送重置邮件。|Если email зарегистрирован, придёт письмо для сброса.
Không gửi được thư.|Could not send the email.|メールを送信できませんでした。|邮件发送失败。|Не удалось отправить письмо.
Tệp mới|New folder|新しいフォルダー|新建文件夹|Новая папка
Chuyển vào tệp|Move to folder|フォルダーへ移動|移入文件夹|Переместить в папку
Ngoài tệp|No folder|フォルダーなし|不在文件夹|Без папки
🔒 Đặt mã khóa|🔒 Set password|🔒 ロックを設定|🔒 设置密码|🔒 Задать пароль
🔓 Bỏ mã khóa|🔓 Remove password|🔓 ロックを解除|🔓 移除密码|🔓 Снять пароль
🔐 Khóa lại|🔐 Lock now|🔐 今すぐロック|🔐 立即锁定|🔐 Заблокировать
🔑 Mở khóa|🔑 Unlock|🔑 ロック解除|🔑 解锁|🔑 Открыть
🔒 Mở khóa|🔒 Unlock|🔒 ロック解除|🔒 解锁|🔒 Разблокировка
Đã khóa|Locked|ロック中|已锁定|Заблокировано
Xác nhận|Confirm|確認|确认|Подтвердить
Xóa tệp|Delete folder|フォルダー削除|删除文件夹|Удалить папку
Đã xóa tệp|Folder deleted|フォルダーを削除しました|文件夹已删除|Папка удалена
Đã xóa ghi chép|Note deleted|ノートを削除しました|笔记已删除|Заметка удалена
Quên mật khẩu thì không thể khôi phục nội dung.|A forgotten password cannot be recovered.|パスワードを忘れると復元できません。|忘记密码将无法恢复内容。|Забытый пароль восстановить нельзя.
Trình duyệt cần HTTPS để mã hóa.|Encryption needs HTTPS.|暗号化にはHTTPSが必要です。|加密需要 HTTPS。|Для шифрования нужен HTTPS.
Không giải mã được ghi chép này.|Could not decrypt this note.|このノートを復号できません。|无法解密此笔记。|Не удалось расшифровать.
Bỏ mã khóa? Nội dung sẽ được lưu không mã hóa.|Remove the password? Content will be stored unencrypted.|ロックを解除しますか？暗号化されずに保存されます。|移除密码？内容将不加密保存。|Снять пароль? Текст будет без шифрования.
Xóa tệp và toàn bộ ghi chép bên trong?|Delete the folder and all its notes?|フォルダーと中のノートを削除しますか？|删除文件夹及其中所有笔记？|Удалить папку со всеми заметками?
Xóa ghi chép đã khóa?|Delete the locked note?|ロックされたノートを削除しますか？|删除已锁定的笔记？|Удалить защищённую заметку?
Quên mật khẩu?|Forgot password?|パスワードをお忘れですか？|忘记密码？|Забыли пароль?`.split('\n').forEach((row) => {
        const [vi, en, ja, zh, ru] = row.split('|');
        if (!vi.includes('{}')) { exact.set(vi, { en, ja, zh, ru }); return; }
        const re = new RegExp('^' + vi.split('{}').map((p) => p.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')).join('(.+?)') + '$');
        patterns.push({ re, en, ja, zh, ru, size: vi.replace(/{}/g, '').length });
      });
      patterns.sort((a, b) => b.size - a.size); // More specific patterns take priority
      function t(text) {
        if (lang === 'vi') return text;
        const core = text.trim().normalize('NFC');
        if (!core) return text;
        let out = exact.get(core)?.[lang];
        if (out === undefined) for (const p of patterns) {
          const m = core.match(p.re);
          if (m) { let k = 0; out = p[lang].replace(/\{(\d?)\}/g, (_, i) => t(m[(i === '' ? k++ : Number(i)) + 1])); break; }
        }
        return out === undefined ? text : text.match(/^\s*/)[0] + out + text.match(/\s*$/)[0];
      }
      // User-entered content is kept as is, never translated
      const USER = '.acc-name[data-user], .nb-name, .fc-name, .fc-side, #noteInput, #nbBody, #annBody, .ann-body, .ann-title, .day-note, .task-text, .sr-text, .sub-text, .day-task, .span-bar, .span-bar span, .span-list b, .up span, .hb-name, .hb-title, .fc-face, .fc-back, .card-row b, .subj-head b, .nb-item small, .chat-who, .chat-text, script, style';
      function apply(node, key, current, write) {
        const saved = memo.get(node) || {};
        memo.set(node, saved);
        let item = saved[key];
        if (!item || item.out !== current) item = saved[key] = { src: current };
        item.out = t(item.src);
        if (item.out !== current) write(item.out);
      }
      function walk(node) {
        if (node.nodeType === 3) {
          const parent = node.parentElement;
          if (!parent || parent.matches(USER) || parent.closest('#noteInput, #nbBody, #annBody, .ann-body, .day-note')) return;
          apply(node, 'text', node.nodeValue, (v) => { node.nodeValue = v; });
        } else if (node.nodeType === 1 && !node.matches('script, style')) {
          ATTRS.forEach((a) => { if (node.hasAttribute(a)) apply(node, a, node.getAttribute(a), (v) => node.setAttribute(a, v)); });
          node.childNodes.forEach(walk);
        }
      }
      new MutationObserver((list) => list.forEach((m) => {
        if (m.type === 'childList') m.addedNodes.forEach(walk); else walk(m.target);
      })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      return {
        t,
        locale: () => ({ vi: 'vi-VN', en: 'en-GB', ja: 'ja-JP', zh: 'zh-CN', ru: 'ru-RU' }[lang]),
        set(next) { lang = ['vi', 'en', 'ja', 'zh', 'ru'].includes(next) ? next : 'en'; document.documentElement.lang = lang; walk(document.body); },
      };
    })();
