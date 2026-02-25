<?php
/**
 * Folder browser for _wvw: root lists folders as /wvw/{name}, deeper paths list subfolders.
 * Requires Apache mod_rewrite and www/.htaccess for clean URLs.
 */

$BASE_DIR = __DIR__ . '/_wvw';

// Resolve path from REQUEST_URI: /wvw, /wvw/, /wvw/foo, /wvw/foo/bar
$requestUri = $_SERVER['REQUEST_URI'] ?? '';
$requestUri = preg_replace('#\?.*$#', '', $requestUri);
$requestUri = rawurldecode($requestUri);

$path = '';
if (preg_match('#^/wvw(/.*)?$#', $requestUri, $m)) {
    $path = isset($m[1]) ? trim($m[1], '/') : '';
}
// Root / also shows _wvw contents (path stays empty)

// Normalize and validate path (no traversal, single base)
$segments = $path === '' ? [] : array_filter(explode('/', $path), fn($s) => $s !== '');
$safe = [];
foreach ($segments as $seg) {
    if ($seg === '..' || strpos($seg, "\0") !== false) {
        $path = '';
        $safe = [];
        break;
    }
    $safe[] = $seg;
}
$path = implode('/', $safe);

$absolutePath = $BASE_DIR;
if ($path !== '') {
    $absolutePath = $BASE_DIR . '/' . str_replace(['../', '..'], '', $path);
}
$absolutePath = rtrim(realpath($absolutePath) ?: $absolutePath, '/');

// Restrict to base: if realpath resolved outside _wvw, fall back to base
$baseReal = realpath($BASE_DIR);
if ($baseReal === false || strpos($absolutePath, $baseReal) !== 0) {
    $absolutePath = $baseReal ?: $BASE_DIR;
    $path = '';
}

$pathSegments = $path === '' ? [] : explode('/', $path);

// First-level directories under _wvw for "Select Guild" dropdown
$guilds = [];
if ($baseReal && is_dir($baseReal)) {
    $entries = @scandir($baseReal) ?: [];
    foreach ($entries as $name) {
        if ($name === '.' || $name === '..') continue;
        if (is_dir($baseReal . '/' . $name)) {
            $guilds[] = $name;
        }
    }
    sort($guilds, SORT_NATURAL);
}
$guild_name_map = [
    'DD' => 'Dragons of Draezor',
    'CORE30' => 'Core Trinta',
];

// Pre-fill filter when path is guild/YYYYMMDD
$filterGuild = '';
$filterDate = '';
if (count($pathSegments) === 2) {
    $filterGuild = $pathSegments[0];
    $dateSeg = $pathSegments[1];
    if (preg_match('/^(\d{4})(\d{2})(\d{2})$/', $dateSeg, $dm)) {
        $filterDate = $dm[1] . '-' . $dm[2] . '-' . $dm[3];
    }
}

$dirExists = is_dir($absolutePath);
$dirs = [];
$files = [];
if ($dirExists) {
    $entries = @scandir($absolutePath) ?: [];
    foreach ($entries as $name) {
        if ($name === '.' || $name === '..') continue;
        $full = $absolutePath . '/' . $name;
        if (is_dir($full)) {
            $dirs[] = $name;
        } else {
            $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (in_array($ext, ['html', 'htm'], true)) {
                $files[] = $name;
            }
        }
    }
    sort($dirs, SORT_NATURAL);
    sort($files, SORT_NATURAL);
}

$pageTitle = $path === '' ? 'WvW logs' : 'WvW / ' . implode(' / ', $pathSegments);
$breadcrumbSegments = $pathSegments;
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo htmlspecialchars($pageTitle); ?></title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
</head>
<body>
    <div class="container py-4">
        <div class="card mb-4">
            <div class="card-body">
                <div class="row g-3 align-items-end">
                    <div class="col-12 col-md-4">
                        <label for="filter-guild" class="form-label">Escolha uma Guilda</label>
                        <select id="filter-guild" class="form-select">
                            <?php foreach ($guilds as $name): ?>
                            <option value="<?php echo htmlspecialchars($name); ?>"<?php echo $filterGuild === $name ? ' selected' : ''; ?>><?php echo htmlspecialchars($guild_name_map[$name] ?? $name); ?></option>
                            <?php endforeach; ?>
                        </select>
                    </div>
                    <div class="col-12 col-md-4">
                        <label for="filter-date" class="form-label">Data da Partida</label>
                        <input type="date" id="filter-date" class="form-control" value="<?php echo htmlspecialchars($filterDate); ?>">
                    </div>
                    <div class="col-12 col-md-auto">
                        <button type="button" id="filter-search" class="btn btn-primary">Buscar</button>
                    </div>
                </div>
            </div>
        </div>

        <nav aria-label="breadcrumb">
            <ol class="breadcrumb">
                <li class="breadcrumb-item"><a href="/">Home</a></li>
                <li class="breadcrumb-item"><a href="/wvw">wvw</a></li>
                <?php
                $acc = '';
                foreach ($breadcrumbSegments as $i => $seg):
                    $acc .= ($acc === '' ? '' : '/') . $seg;
                    $href = '/wvw/' . $acc;
                    $isLast = ($i === count($breadcrumbSegments) - 1);
                ?>
                <li class="breadcrumb-item <?php echo $isLast ? 'active' : ''; ?>" <?php echo $isLast ? 'aria-current="page"' : ''; ?>>
                    <?php if ($isLast): ?>
                        <?php echo htmlspecialchars($seg); ?>
                    <?php else: ?>
                        <a href="<?php echo htmlspecialchars($href); ?>"><?php echo htmlspecialchars($seg); ?></a>
                    <?php endif; ?>
                </li>
                <?php endforeach; ?>
            </ol>
        </nav>

        <h1 class="h4 mb-4"><?php echo htmlspecialchars($pageTitle); ?></h1>

        <?php if (!$dirExists): ?>
            <p class="text-muted">Pasta não encontrada.</p>
        <?php elseif (count($dirs) === 0 && count($files) === 0): ?>
            <p class="text-muted">Esta pasta está vazia.</p>
        <?php else: ?>
            <?php if (count($dirs) > 0): ?>
                <ul class="list-group list-group-flush mb-4">
                    <?php foreach ($dirs as $name):
                        $linkPath = $path === '' ? $name : $path . '/' . $name;
                        $href = '/wvw/' . $linkPath;
                    ?>
                    <li class="list-group-item list-group-item-action">
                        <a href="<?php echo htmlspecialchars($href); ?>" class="text-decoration-none">
                            <span class="me-2" aria-hidden="true">📁</span><?php echo htmlspecialchars($name); ?>
                        </a>
                    </li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
            <?php if (count($files) > 0): ?>
                <h2 class="h6 mb-2">Arquivos</h2>
                <ul class="list-group list-group-flush">
                    <?php
                    $fileBase = '/wvw/' . ($path === '' ? '' : $path . '/');
                    foreach ($files as $name):
                        $href = $fileBase . $name;
                    ?>
                    <li class="list-group-item list-group-item-action">
                        <a href="<?php echo htmlspecialchars($href); ?>" class="text-decoration-none" target="_blank" rel="noopener">
                            <span class="me-2" aria-hidden="true">📄</span><?php echo htmlspecialchars($name); ?>
                        </a>
                    </li>
                    <?php endforeach; ?>
                </ul>
            <?php endif; ?>
        <?php endif; ?>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
    <script>
(function() {
    var btn = document.getElementById('filter-search');
    var guildSelect = document.getElementById('filter-guild');
    var dateInput = document.getElementById('filter-date');
    if (!btn || !guildSelect || !dateInput) return;
    btn.addEventListener('click', function() {
        var guild = (guildSelect.value || '').trim();
        var dateVal = (dateInput.value || '').trim();
        if (!guild) {
            guildSelect.focus();
            return;
        }
        if (!dateVal) {
            dateInput.focus();
            return;
        }
        var dateFormatted = dateVal.replace(/-/g, '');
        window.location.href = '/wvw/' + encodeURIComponent(guild) + '/' + dateFormatted;
    });
})();
    </script>
</body>
</html>
