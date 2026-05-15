---
layout: default
title: "Smart Contract Hack Case Studies"
---
<div class="cs-detail-hero" style="background:linear-gradient(135deg,#1a0a2e 0%,#1a1a2e 100%);color:white;padding:48px 24px;">
  <div style="max-width:800px;margin:0 auto;">
    <a href="/" style="color:rgba(255,255,255,0.7);text-decoration:none;font-size:14px;">&#x2190; Home</a>
    <h1 style="font-size:36px;margin:16px 0;">&#x2620;&#xFE0F; Smart Contract Hack Case Studies</h1>
    <p style="opacity:0.85;font-size:18px;">Real exploits analyzed in depth — understand how $600M+ was stolen and what you can learn from each attack.</p>
  </div>
</div>
<div class="case-studies-list">
  <div class="cs-grid">
    {% assign sorted_studies = site.case_studies | sort: "order" %}
    {% for cs in sorted_studies %}
    <a href="{{ cs.url }}" style="text-decoration:none;color:inherit;">
      <div class="cs-card">
        <div class="cs-chips">
          <span class="stat-chip amount">&#x1F4B8; {{ cs.amount }}</span>
          <span class="stat-chip type">&#x1F512; {{ cs.vuln_type }}</span>
          <span class="stat-chip date">&#x1F4C5; {{ cs.date }}</span>
        </div>
        <h3>{{ cs.title }}</h3>
        <p class="cs-desc">{{ cs.summary }}</p>
        <span class="cs-read-btn">Read Case Study &#x2192;</span>
      </div>
    </a>
    {% endfor %}
  </div>
</div>
