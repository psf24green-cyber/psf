@echo off
chcp 65001 >nul
REM รันครั้งเดียว: คลิกขวา - Run as administrator
netsh http add urlacl url=http://+:8080/ user=Everyone
netsh advfirewall firewall add rule name="PSF WO web 8080" dir=in action=allow protocol=TCP localport=8080
echo.
echo เสร็จแล้ว - ต่อไปดับเบิลคลิก "เปิดเว็บใบสั่งงาน.bat"
pause
