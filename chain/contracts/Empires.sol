// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract Crown is ERC20 {
    address public game; address private immutable _d;
    constructor() ERC20("Crown", "CROWN") { _d = msg.sender; }
    function setGame(address g) external { require(msg.sender == _d && game == address(0)); game = g; }
    function mint(address to, uint256 a) external { require(msg.sender == game); _mint(to, a); }
    function burnFrom(address f, uint256 a) external { require(msg.sender == game); _burn(f, a); }
    function getOwner() external view returns (address) { return _d; }
}

contract Empires is ERC721 {
    Crown public immutable crown;
    address public immutable relayer;
    address public immutable admin;
    IERC20 public usdt;
    address public treasury;

    enum Kind { Flag, Skin, Trophy }
    struct Item { Kind kind; uint16 variant; }
    mapping(uint256 => Item) public items;
    uint256 public nextId;

    mapping(address => bool) public claimed;
    mapping(uint16 => uint256) public skinPriceCrown;
    mapping(uint16 => uint256) public skinPriceUsdt;

    struct Match { bytes32 seedHash; bool settled; uint8 humans; address[4] players; }
    mapping(bytes32 => Match) public matches;
    mapping(address => uint256) public earned;
    mapping(address => uint256) public wins;
    uint256 public constant DAILY_CAP = 300 ether;
    mapping(address => mapping(uint256 => uint256)) public dailyEarned; // wallet => UTC day => CROWN paid from matches
    mapping(address => mapping(uint16 => bool)) public owned;            // wallet => skin
    mapping(uint16 => uint256) public skinPriceKub;

    event MatchStarted(bytes32 indexed matchId, bytes32 seedHash);
    event MatchSettled(bytes32 indexed matchId, address winner, bytes32 seed, bytes32 chronicleHash, uint8[4] vp, uint8 rounds);
    event ItemMinted(address indexed to, uint256 indexed id, Kind kind, uint16 variant);

    constructor(Crown c, address relayer_) ERC721("Empires Collection", "EMPIRE") {
        crown = c; relayer = relayer_; admin = msg.sender; treasury = msg.sender;
    }
    modifier onlyRelayer() { require(msg.sender == relayer, "relayer"); _; }
    modifier onlyAdmin() { require(msg.sender == admin, "admin"); _; }

    function claimStarter(uint16 nation) external {
        require(!claimed[msg.sender], "claimed");
        claimed[msg.sender] = true;
        crown.mint(msg.sender, 100 ether);
        _mintItem(msg.sender, Kind.Flag, nation);
    }

    function buySkin(uint16 skin) external {
        uint256 p = skinPriceCrown[skin]; require(p > 0, "no skin");
        _claimSkin(msg.sender, skin);
        crown.burnFrom(msg.sender, p);
        _mintItem(msg.sender, Kind.Skin, skin);
    }

    function buySkinUSDT(uint16 skin) external {
        uint256 p = skinPriceUsdt[skin]; require(p > 0 && address(usdt) != address(0), "no usdt");
        _claimSkin(msg.sender, skin);
        require(usdt.transferFrom(msg.sender, treasury, p), "pay");
        _mintItem(msg.sender, Kind.Skin, skin);
    }

    /// Pay native KUB for a fixed-price skin. The contract never holds the money: it goes straight to treasury.
    function buySkinKUB(uint16 skin) external payable {
        uint256 p = skinPriceKub[skin]; require(p > 0, "no kub price");
        require(msg.value == p, "wrong amount");
        _claimSkin(msg.sender, skin);
        _mintItem(msg.sender, Kind.Skin, skin);
        (bool ok, ) = treasury.call{value: p}("");
        require(ok, "pay");
    }

    function _claimSkin(address who, uint16 skin) internal {
        require(!owned[who][skin], "owned");
        owned[who][skin] = true;
    }

    /// humans = real human seats (with or without a wallet); wallet-less seats pass address(0)
    function startMatch(bytes32 id, address[4] calldata p, uint8 humans, bytes32 seedHash) external onlyRelayer {
        require(matches[id].seedHash == 0 && seedHash != 0, "exists");
        uint8 wallets;
        for (uint i; i < 4; i++) {
            if (p[i] == address(0)) continue;
            wallets++;
            for (uint j; j < i; j++) require(p[j] != p[i], "dup wallet"); // 1 wallet per seat
        }
        require(humans <= 4 && humans >= wallets, "humans");
        matches[id] = Match(seedHash, false, humans, p);
        emit MatchStarted(id, seedHash);
    }

    function playersOf(bytes32 id) external view returns (address[4] memory) { return matches[id].players; }

    enum Ev { Delivery, UniqueBuilt, CityCaptured }
    event LiveEvent(bytes32 indexed matchId, uint32 indexed seq, Ev kind, address player, uint16 a, uint16 b, uint8 round);
    mapping(bytes32 => mapping(uint32 => bool)) public seen;
    mapping(bytes32 => mapping(uint16 => bool)) public trophyMinted;

    function recordEvent(bytes32 id, uint32 seq, Ev kind, uint8 playerIdx, uint16 a, uint16 b, uint8 round) external onlyRelayer {
        Match storage m = matches[id];
        require(m.seedHash != 0 && !m.settled && !seen[id][seq] && playerIdx < 4, "bad event");
        // fix: unique id must be 0..3, otherwise settleMatch could never see it and the id space is unbounded
        require(kind != Ev.UniqueBuilt || a < 4, "bad unique");
        seen[id][seq] = true;
        address pl = m.players[playerIdx];
        if (kind == Ev.UniqueBuilt && pl != address(0) && !trophyMinted[id][a]) {
            trophyMinted[id][a] = true;
            _mintItem(pl, Kind.Trophy, a);
        }
        emit LiveEvent(id, seq, kind, pl, a, b, round);
    }

    /// finishedMask bit i = seat i played to the end. Leavers and bots are never paid.
    function settleMatch(bytes32 id, uint8[4] calldata vp, uint8 winner, uint8[4] calldata uniqueHolder,
                         bytes32 seed, bytes32 chronicleHash, uint8 rounds, uint8 finishedMask) external onlyRelayer {
        Match storage m = matches[id];
        require(m.seedHash != 0 && !m.settled && keccak256(abi.encode(seed)) == m.seedHash, "bad");
        m.settled = true;
        if (m.humans >= 2) _payout(m, vp, winner, finishedMask); // anti-farming: needs 2+ real players
        for (uint16 u; u < 4; u++) {
            uint8 h = uniqueHolder[u];
            if (h < 4 && m.players[h] != address(0) && !trophyMinted[id][u]) {
                trophyMinted[id][u] = true;
                _mintItem(m.players[h], Kind.Trophy, u);
            }
        }
        emit MatchSettled(id, winner < 4 ? m.players[winner] : address(0), seed, chronicleHash, vp, rounds);
    }

    /// 20 + 10 per VP + 30 for the winner, capped at 300 CROWN per wallet per UTC day.
    function _payout(Match storage m, uint8[4] calldata vp, uint8 winner, uint8 mask) internal {
        uint256 day = block.timestamp / 1 days;
        for (uint i; i < 4; i++) {
            address pl = m.players[i];
            if (pl == address(0) || (mask >> i) & 1 == 0) continue;
            uint256 r = 20 ether + uint256(vp[i]) * 10 ether + (i == winner ? 30 ether : 0);
            uint256 used = dailyEarned[pl][day];
            uint256 left = used >= DAILY_CAP ? 0 : DAILY_CAP - used;
            if (r > left) r = left;
            if (i == winner) wins[pl]++;
            if (r == 0) continue;
            dailyEarned[pl][day] = used + r;
            earned[pl] += r;
            crown.mint(pl, r);
        }
    }

    function setUsdt(IERC20 u) external onlyAdmin { usdt = u; }
    function setSkinPrice(uint16 skin, uint256 crownPrice, uint256 usdtPrice) external onlyAdmin {
        skinPriceCrown[skin] = crownPrice; skinPriceUsdt[skin] = usdtPrice;
    }

    function setSkinKub(uint16 skin, uint256 kubPrice) external onlyAdmin { skinPriceKub[skin] = kubPrice; }

    function _mintItem(address to, Kind k, uint16 v) internal {
        uint256 id = ++nextId; items[id] = Item(k, v); _mint(to, id);
        emit ItemMinted(to, id, k, v);
    }

    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = super._update(to, id, auth);
        require(from == address(0), "soulbound"); // flags, skins and trophies are bound to the wallet
    }
}
