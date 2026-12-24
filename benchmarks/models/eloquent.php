<?php

declare(strict_types=1);

require __DIR__.'/vendor/autoload.php';

use Illuminate\Database\Capsule\Manager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

final class Monitor extends Model
{
    public $timestamps = false;
    protected $guarded = [];

    public function checks(): HasMany
    {
        return $this->hasMany(Check::class);
    }
}

final class Check extends Model
{
    public $timestamps = false;
}

function operation(string $op, int $id, bool $verify = false): int
{
    switch ($op) {
        case 'find':
            return Monitor::findOrFail($id)->id;
        case 'list':
        case 'related':
            $query = Monitor::where('enabled', true)->where('id', '>=', $id)->orderBy('id')->limit(20);
            if ($op === 'related') {
                $query->with('checks');
            }
            $rows = $query->get();
            if ($verify) {
                if ($rows->count() !== 20) {
                    throw new RuntimeException('Incomplete page');
                }
                foreach ($rows as $i => $row) {
                    $key = 2 * $i + 1;
                    if ($row->id !== $key || $row->name !== 'site-'.$key || !$row->enabled ||
                        $row->last_status !== 'up' || $row->owner_id !== null ||
                        $row->relationLoaded('checks') !== ($op === 'related')) {
                        throw new RuntimeException('Unexpected monitor');
                    }
                    if ($op === 'related' && ($row->checks->count() !== 2 ||
                        $row->checks->pluck('monitor_id')->all() !== [$key, $key] ||
                        $row->checks->sortBy('id')->pluck('status', 'id')->all() !== [2*$key-1 => 'up', 2*$key => 'down'])) {
                        throw new RuntimeException('Unexpected checks');
                    }
                }
            }
            return $rows[19]->id + ($op === 'related' ? $rows[19]->checks->count() : 0);
        case 'count':
            return Monitor::where('enabled', true)->count();
        case 'insert':
            return Monitor::create([
                'name' => 'new-'.$id,
                'enabled' => true,
                'last_status' => 'up',
                'owner_id' => null,
            ])->id;
        case 'update':
            return Monitor::whereKey($id)->update(['last_status' => 'down']);
        case 'delete':
            return Monitor::whereKey($id)->delete();
        default:
            throw new InvalidArgumentException($op);
    }
}

$capsule = new Manager();
$capsule->addConnection(['driver' => 'sqlite', 'database' => ':memory:']);
$capsule->bootEloquent();
$pdo = $capsule->getConnection()->getPdo();
$fixture = file_get_contents(__DIR__.'/fixture.sql');
$n = (int) $argv[1];
$out = [];
foreach (array_slice($argv, 2) as $op) {
    $pdo->exec($fixture);
    for ($id = 1; $id <= 32; $id++) {
        operation($op, $id, $id === 1);
    }
    $pdo->exec('DROP TABLE checks; DROP TABLE monitors;'.$fixture);
    $sum = 0;
    $start = hrtime(true);
    for ($id = 1; $id <= $n; $id++) {
        $sum += operation($op, $id);
    }
    $ns = hrtime(true) - $start;
    [$state, $engine] = $pdo->query(file_get_contents(__DIR__.'/state.sql'))->fetch(PDO::FETCH_NUM);
    $out[$op] = compact('ns', 'sum', 'state', 'engine');
    $pdo->exec('DROP TABLE checks; DROP TABLE monitors');
}
echo json_encode($out, JSON_THROW_ON_ERROR), PHP_EOL;
