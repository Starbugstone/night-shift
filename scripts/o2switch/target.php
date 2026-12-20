<?php
declare(strict_types=1);

/** Separate checkouts keep one poller's fetch from changing the other's FETCH_HEAD. */
function nightShiftTarget(string $target, string $home, string $php): array
{
    $branch = match ($target) {
        'preprod' => 'preprod',
        'production' => 'main',
        default => throw new InvalidArgumentException('Choose preprod or production.'),
    };
    $name = "night-shift-$target";
    $root = "$home/apps/$name";
    return [
        'root' => $root,
        'repository_path' => "$home/repositories/$name",
        'github_repository' => 'Starbugstone/night-shift',
        'branch' => $branch,
        'workflow' => 'ci.yml',
        'token_file' => "$root/shared/github-token",
        'php_bin' => $php,
        'composer_bin' => '/usr/local/bin/composer', // Unused by vite-static.
        'node_bin_dir' => '/opt/alt/alt-nodejs24/root/usr/bin',
        'url' => $target === 'preprod' ? 'https://preprod.nightshift.starbugstone.com' : 'https://nightshift.starbugstone.com',
        'keep_releases' => 3,
        'profile' => 'vite-static',
        'frontend_dir' => '.',
        'frontend_output' => 'dist',
        'health_mode' => 'static',
    ];
}
