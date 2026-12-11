from __future__ import annotations

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Cause

DEFAULT_CAUSES = [
    {
        "slug": "education",
        "title": "Education for Children",
        "category": "Education",
        "description": "Smart classrooms, learning kits, remedial mentoring, and school scholarships for children across Gadhinglaj and rural Maharashtra.",
        "impact_summary": "640+ students supported across 12 community classrooms",
        "location": "Gadhinglaj & Kolhapur District, Maharashtra",
        "goal_amount": Decimal("1200000.00"),
        "base_raised_amount": Decimal("846000.00"),
        "image_url": "https://images.unsplash.com/photo-1524069290683-0457abfe42c3?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    },
    {
        "slug": "healthcare",
        "title": "Mobile Health & Maternal Care",
        "category": "Healthcare",
        "description": "Preventive check-ups, maternal nutrition screenings, essential diagnostics, and medicine camps for underserved villages.",
        "impact_summary": "1,850+ patients screened at weekly mobile clinics",
        "location": "Gadhinglaj & Surrounding Talukas",
        "goal_amount": Decimal("950000.00"),
        "base_raised_amount": Decimal("721000.00"),
        "image_url": "https://images.unsplash.com/photo-1575468332949-4bd46064dd66?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    },
    {
        "slug": "water",
        "title": "Village Water Security",
        "category": "Clean Water",
        "description": "Restoring community water points, filtration units, and training local water committees for year-round safe drinking water.",
        "impact_summary": "8 village water committees trained and active",
        "location": "Rural Maharashtra",
        "goal_amount": Decimal("800000.00"),
        "base_raised_amount": Decimal("492000.00"),
        "image_url": "https://images.unsplash.com/photo-1596787474386-791461ec4bba?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    },
    {
        "slug": "food",
        "title": "Family Nutrition Network",
        "category": "Food Security",
        "description": "Monthly dry-ration nutrition kits, school mid-day meal support, and community kitchen initiatives for vulnerable families.",
        "impact_summary": "430+ families receiving steady monthly nutrition support",
        "location": "Gadhinglaj & Delhi NCR Partner Clusters",
        "goal_amount": Decimal("650000.00"),
        "base_raised_amount": Decimal("418000.00"),
        "image_url": "https://images.unsplash.com/photo-1593113598332-cd288d649433?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    },
    {
        "slug": "environment",
        "title": "Neighbourhood Forests & Climate Action",
        "category": "Environment",
        "description": "Native tree plantation drives, school eco-clubs, and rainwater harvesting structures led alongside local residents.",
        "impact_summary": "3,200+ native saplings planted with 82% survival",
        "location": "Kolhapur & Tamil Nadu Green Corridors",
        "goal_amount": Decimal("500000.00"),
        "base_raised_amount": Decimal("335000.00"),
        "image_url": "https://images.unsplash.com/photo-1598335624134-5bceb5de202d?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
    },
]


def ensure_default_causes(db: Session) -> list[Cause]:
    existing = list(db.scalars(select(Cause).order_by(Cause.created_at.asc())))
    if existing:
        return existing
    for item in DEFAULT_CAUSES:
        db.add(Cause(**item))
    db.commit()
    return list(db.scalars(select(Cause).order_by(Cause.created_at.asc())))
