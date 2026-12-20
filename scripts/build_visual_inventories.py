"""Refresh the current public asset and page-direction registers."""
from build_page_direction_register import main as pages
from build_visual_asset_manifest import main as assets


def main():
    assets()
    pages()


if __name__ == '__main__':
    main()
