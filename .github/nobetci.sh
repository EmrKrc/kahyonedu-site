#!/usr/bin/env bash
# Kahyon site nöbetçisi (07.12.2026): saatte bir yayındaki siteyi kontrol eder.
# Sorun bulursa çıkış kodu 1 verir; iş akışı depoda "nobetci" etiketli bir konu açar (GitHub e-posta gönderir).
set -u
ALAN="${ALAN:?ALAN tanımlı değil}"
R=rapor.txt; : > "$R"; hata=0
bad(){ echo "- $1" | tee -a "$R"; hata=1; }
GH="185.199.108.153 185.199.109.153 185.199.110.153 185.199.111.153"

# 1) Alan adı kayıtları (biri alan adını ele geçirip başka yere yönlendirirse yakalanır)
for dns in 1.1.1.1 8.8.8.8; do
  a=$(dig +short A "$ALAN" @"$dns" | sort | tr '\n' ' ' | sed 's/ $//')
  [ "$a" = "$GH" ] || bad "DNS A kaydı beklenenden farklı ($dns): '$a'"
done
w=$(dig +short CNAME "www.$ALAN" @1.1.1.1)
[ "$w" = "emrkrc.github.io." ] || bad "www kaydı beklenenden farklı: '$w'"
ns=$(dig +short NS "$ALAN" @1.1.1.1 | sort | tr '\n' ' ')
[ "$(echo "$ns" | grep -o 'turkticaret.net' | wc -l)" -ge 2 ] || bad "Ad sunucuları değişmiş: '$ns'"

# 2) Erişim ve HTTPS
k=$(curl -s -o /dev/null -w '%{http_code}' -m 25 "https://$ALAN/")
[ "$k" = 200 ] || bad "Ana sayfa açılmıyor (HTTP $k)"
y=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -m 25 "http://$ALAN/")
case "$y" in 301\ https://$ALAN/*) ;; *) bad "http → https yönlendirmesi bozuk: '$y'";; esac
son=$(echo | openssl s_client -servername "$ALAN" -connect "$ALAN:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
if [ -n "$son" ]; then
  kalan=$(( ( $(date -d "$son" +%s) - $(date +%s) ) / 86400 ))
  [ "$kalan" -ge 14 ] || bad "HTTPS sertifikası $kalan gün içinde bitiyor"
else
  bad "HTTPS sertifikası okunamadı"
fi

# 3) İçerik bütünlüğü: yayındaki her dosya depodakiyle birebir aynı mı?
yas=$(( $(date +%s) - $(git log -1 --format=%ct) ))
if [ "$yas" -lt 1800 ]; then
  echo "Son değişiklik $((yas/60)) dk önce; yayın oturması için içerik karşılaştırması bu tur atlandı."
else
  : > fark.txt; n=0
  for f in $(git ls-files | grep -E '\.(html|js|css|json|webmanifest|txt|svg)$' | grep -v '^\.'); do
    n=$((n+1))
    canli=$(curl -s -m 25 "https://$ALAN/$f" | sha256sum | cut -d' ' -f1)
    yerel=$(sha256sum "$f" | cut -d' ' -f1)
    [ "$canli" = "$yerel" ] || echo "$f" >> fark.txt
  done
  if [ -s fark.txt ]; then
    bad "Yayındaki $(wc -l < fark.txt) dosya depodakinden farklı: $(head -10 fark.txt | tr '\n' ' ')"
  else
    echo "İçerik: $n dosya depoyla birebir aynı."
  fi
fi

[ "$hata" = 0 ] && echo "Sorun yok: $ALAN" || echo "SORUN VAR: $ALAN"
exit "$hata"
