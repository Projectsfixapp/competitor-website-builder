#!/bin/sh
# Legt einen Motor-Job aus einem App-Projekt an: job_aus_projekt.sh <projectId> <jobname>
set -e
P=$1; J=/opt/bau/cwb/jobs/$2
[ -e "$J" ] && { echo "Job existiert schon: $J"; exit 1; }
mkdir -p "$J"
q() { docker exec cwb-db sh -c "MYSQL_PWD=\"\$MYSQL_ROOT_PASSWORD\" mysql -uroot cwb --default-character-set=utf8mb4 -N -B -e \"$1\""; }
q "SELECT JSON_OBJECT('projekt_id',id,'firma',name,'eigene_url',ownSiteUrl,'kundenwunsch',customerBrief,'designstil',COALESCE(designStyle,'auto'),'farben_app',accentColors,'logo_upload',uploadedLogoUrl,'bilder_upload',uploadedImageUrls) FROM projects WHERE id=$P" > "$J/projekt.json"
q "SELECT JSON_ARRAYAGG(url) FROM competitor_urls WHERE projectId=$P" > "$J/mb.json"
q "SELECT JSON_OBJECT('usps',usps,'keywords',keywords,'toneOfVoice',toneOfVoice,'structurePatterns',structurePatterns,'ctaPatterns',ctaPatterns,'targetAudience',targetAudience,'competitorSummaries',competitorSummaries) FROM analysis_results WHERE projectId=$P ORDER BY id DESC LIMIT 1" > "$J/analyse.json" || true
python3 - "$J" <<'PY'
import json,sys
j=sys.argv[1]
p=json.load(open(j+"/projekt.json"))
p["mitbewerber_urls"]=json.load(open(j+"/mb.json")) or []
try: p["analyse_app"]=json.load(open(j+"/analyse.json"))
except Exception: p["analyse_app"]=None
json.dump(p,open(j+"/eingabe.json","w"),ensure_ascii=False,indent=1)
print(p["firma"],p["eigene_url"],len(p["mitbewerber_urls"]),"Mitbewerber, stil",p["designstil"])
PY
rm -f "$J/projekt.json" "$J/mb.json" "$J/analyse.json"
echo neu > "$J/status"
chown -R 1000:1000 "$J"
