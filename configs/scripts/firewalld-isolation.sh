#!/usr/bin/env bash
# Host firewalld isolation for the lab. Drops every lab subnet from reaching the real LAN,
# Tailscale, and the host's own IPs (FORWARD = routed, INPUT = VMs hitting host directly).
# Masquerade still permits lab -> PUBLIC internet (BUILD mode); lab can never address local.
#
# Replace the placeholders with your real values locally. Run with sudo.
set -euo pipefail

REAL_LAN="<REAL_LAN>/24"          # e.g. your home LAN, 192.168.x.0/24
TS_CGNAT="100.64.0.0/10"          # Tailscale CGNAT range
HOST_LAN_IP="<HOST_LAN_IP>"       # host's real NIC address
HOST_TS_IP="<HOST_TAILSCALE_IP>"  # host's tailscale address

LAB_SUBNETS=("192.168.122.0/24" "10.10.10.0/24" "10.20.20.0/24")

for s in "${LAB_SUBNETS[@]}"; do
  # Routed traffic lab -> real world
  firewall-cmd --permanent --direct --add-rule ipv4 filter FORWARD 0 -s "$s" -d "$REAL_LAN" -j DROP
  firewall-cmd --permanent --direct --add-rule ipv4 filter FORWARD 1 -s "$s" -d "$TS_CGNAT" -j DROP
  # VMs hitting the host's own IPs directly
  firewall-cmd --permanent --direct --add-rule ipv4 filter INPUT 0 -s "$s" -d "$HOST_LAN_IP" -j DROP
  firewall-cmd --permanent --direct --add-rule ipv4 filter INPUT 0 -s "$s" -d "$HOST_TS_IP" -j DROP
done

# Scope the unauthenticated GPU-RPC port to the inference VM only (libvirt zone).
firewall-cmd --zone=libvirt --add-rich-rule=\
'rule family="ipv4" source address="10.20.20.10" port port="50052" protocol="tcp" accept'

firewall-cmd --reload
echo "Applied. Verify: from a lab VM, pings to the real LAN / host / tailscale must time out."
