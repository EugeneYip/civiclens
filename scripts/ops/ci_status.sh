#!/bin/bash
# Print the CI state of a pushed commit on one line: "<count> <name>:<status>:<conclusion> ...".
# It reads the commit's check runs, which GitHub updates as each job starts and finishes; the Actions runs
# listing (actions/runs?head_sha=) can omit a new commit for a long time, which made deploys wait in vain.
# Usage: scripts/ops/ci_status.sh SHA     Environment: CHECKS_API (commits endpoint of the repository).
set -u
SHA=${1:?usage: ci_status.sh SHA}
CHECKS_API=${CHECKS_API:-https://api.github.com/repos/EugeneYip/civiclens/commits}
curl -s "$CHECKS_API/$SHA/check-runs?per_page=100" | python3 -I -c "import json,sys
try: r=json.load(sys.stdin)['check_runs']
except Exception: print('0 api_unreadable'); sys.exit()
print(len(r),' '.join(x['name'].replace(' ','_')+':'+x['status']+':'+str(x['conclusion']) for x in r))"
